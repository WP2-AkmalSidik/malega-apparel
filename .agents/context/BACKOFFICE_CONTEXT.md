# Backoffice Context (`backoffice/`)

> **Status Validitas:** Terverifikasi terhadap source code aktual pada `2026-12-04`.

---

## 1. Peran & Arsitektur Internal

`backoffice/` adalah inti operasional **Malega Apparel** yang dibangun di atas **Laravel 13.17** dan **Livewire 4.4**. Ia menjalankan dua peran sekaligus:
1. **Admin & Operations Portal (Livewire SSR):** Pengelolaan katalog, inventaris, pesanan, pelanggan, membership tier, voucher, keuangan, dan pencetakan label pengiriman.
2. **Backend API & Webhook Hub (`/api/v1/*`):** Melayani `storefront/` serta menerima callback dari **Duitku** dan **Biteship**.

Pola arsitektur internal mengikuti **Action-based Domain Layer** (`app/Actions/<Domain>/*`) yang dipanggil baik oleh Livewire components maupun API Controllers, dengan integrasi pihak ketiga terisolasi di `app/Services/*`.

---

## 2. Modul & Routing Web (`routes/web.php`)

Seluruh rute admin dilindungi `middleware('auth')` (guard `web`, model `App\Models\User`), kecuali `/login` (`guest`) dan `/track/{order_number?}` (public).

| Modul | Route | Komponen / Controller | Tanggung Jawab Utama |
|---|---|---|---|
| Public Tracking | `GET /track/{order_number?}` | `App\Livewire\Public\OrderTracking` | Pelacakan pesanan & resi publik (`#[Url(as: 'q')]`, PII dimasking untuk non-admin). |
| Auth | `GET /login`, `POST /logout` | `App\Livewire\Auth\Login`, closure `logout` | Login staff via `AuthenticateUserAction` (rate limit 5/60s, cek `is_active`). |
| Dashboard | `GET /` | `App\Livewire\Dashboard` | KPI ringkas, produk terlaris, pesanan terbaru, alert stok menipis. |
| Catalog | `GET /catalog/categories` | `Catalog\CategoryIndex` | CRUD kategori produk (`Create/Update/DeleteCategoryAction`). |
| Catalog | `GET /catalog/collections` | `Catalog\CollectionIndex` | CRUD koleksi lookbook (`palette`, `tags`, `products` pivot). |
| Catalog | `GET /catalog/products` | `Catalog\ProductIndex` | CRUD produk, varian (warna x ukuran), gambar, spec kain. |
| Catalog | `GET /catalog/fabric-specs` | `Catalog\FabricSpecIndex` | CRUD template spesifikasi kain (`gramasi`, `material`, `fit_cutting`). |
| Catalog | `GET /catalog/reviews` | `Catalog\ReviewIndex` | Moderasi ulasan pelanggan (`status`, `admin_reply`). |
| Inventory | `GET /inventory` | `Inventory\InventoryIndex` | Monitor stok (`all`/`low`/`out`), inbound, opname, ledger `StockMovement`. |
| Orders | `GET /orders` | `Orders\OrderIndex` | Daftar pesanan, buat order manual, Auto-AWB Biteship, update status/fulfillment. |
| Shipping Label | `GET /orders/{order}/shipping-label` | `ShippingLabelController@print` | Render blade `orders.shipping-label` dengan barcode Code 128 (`Code128BarcodeGenerator`). |
| Customers | `GET /customers`, `/customers/tiers` | `Customers\CustomerIndex`, `MembershipTierIndex` | CRUD pelanggan, riwayat order, export CSV, konfigurasi tier loyalitas. |
| Finance | `GET /finance/payment-logs`, `/cash-flow`, `/reports` | `Finance\PaymentLogsIndex`, `CashFlowIndex`, `FinancialReportIndex` | Log transaksi Duitku (+ sync status), arus kas, laporan keuangan. |
| Marketing | `GET /marketing/vouchers` | `Marketing\VoucherIndex` | CRUD voucher (`percentage`, `fixed_amount`, `free_shipping`) & log pemakaian. |

---

## 3. Domain Actions & Services Utama

- **Inventory (`app/Actions/Inventory/`):** `AddStockInboundAction`, `AdjustStockAction`, `ReserveStockAction`, `ReleaseStockAction`, `FulfillStockAction`. Semua menggunakan `DB::transaction()` + `lockForUpdate()` pada `InventoryItem` dan mencatat ledger immutable `StockMovement`.
- **Orders (`app/Actions/Orders/`):**
  - `CreateOrderAction`: Validasi item, resolusi customer, hitung subtotal/diskon/ongkir/total di server, validasi voucher (`ValidateVoucherAction`), reservasi stok, simpan `Order`, `OrderItem`, `OrderAddress`, `OrderStatusHistory`.
  - `UpdateOrderStatusAction`: Melepas reservasi stok saat `OrderStatus::Cancelled`, menambah `total_orders_count` & `total_spend_amount` saat `OrderStatus::Completed`.
- **Payment (`app/Services/Payment/DuitkuService.php`, `app/Actions/Payment/`):**
  - `ProcessDuitkuPaymentAction` -> `DuitkuService::createInvoice` (HMAC-SHA256).
  - `HandleDuitkuCallbackAction`: Verifikasi signature (HMAC-SHA256 / MD5), validasi nominal `amount == grand_total`, idempoten jika sudah `Paid`, update `Payment` & `Order`.
- **Logistics (`app/Services/Logistics/BiteshipService.php`, `app/Actions/Logistics/`):**
  - `CreateBiteshipShipmentAction`: Buat order Biteship (`Auto-AWB`), simpan `Shipment`, jalankan `FulfillStockAction`.
  - `HandleBiteshipWebhookAction` & `SyncBiteshipTrackingAction`: Sinkronisasi status kurir & menandai `Order` delivered/completed.
- **Scheduler (`routes/console.php`):** `Schedule::command('logistics:sync-active')->everyThirtyMinutes()` (`SyncActiveShipmentsCommand`).

---

## 4. Pedoman Internal `.agent/` vs Implementasi Aktual

Direktori `backoffice/.agent/` berisi pedoman lengkap (`00-core` s.d. `99-project`). Audit menemukan beberapa perbedaan antara `99-project/` dan kode aktual (rincian lengkap di [KNOWN_ISSUES_AND_TECHNICAL_DEBT.md](./KNOWN_ISSUES_AND_TECHNICAL_DEBT.md)):
- `UserPolicy` dan `UserRole::canManage*()` ada di kode tetapi **belum diterapkan** pada rute Livewire di `routes/web.php`.
- Fitur Review (`ReviewIndex`, `ProductReviewController`), Membership Tier (`MembershipTierIndex`, `MembershipTierController`), dan Google Customer Auth (`AuthenticateGoogleCustomerAction`) sudah terimplementasi meski belum tercatat di `99-project/modules.md`.
