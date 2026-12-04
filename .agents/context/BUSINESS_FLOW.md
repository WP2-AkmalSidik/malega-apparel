# Business Flow

> **Status Validitas:** Terverifikasi terhadap implementasi aktual di `backoffice/` dan `storefront/` pada `2026-12-04`.

---

## 1. Alur Checkout, Pembayaran (Duitku) & Reservasi Stok

```mermaid
sequenceDiagram
    actor User as Pelanggan
    participant SF as Storefront (/checkout)
    participant API as Backoffice API (/api/v1)
    participant Action as CreateOrderAction & Inventory
    participant Duitku as Duitku Gateway
    participant DB as Database

    User->>SF: Isi alamat & pilih kurir
    SF->>API: POST /shipping/rates
    API-->>SF: Daftar tarif Biteship / fallback
    User->>SF: Terapkan kode voucher
    SF->>API: POST /vouchers/validate
    API-->>SF: Nominal diskon valid
    User->>SF: Klik Bayar Sekarang
    SF->>API: POST /orders/checkout
    API->>Action: Execute CreateOrderAction (DB::transaction)
    Action->>DB: lockForUpdate() InventoryItem -> ReserveStockAction
    Action->>DB: Simpan Order (pending/unpaid), OrderItem, OrderAddress, VoucherUsage
    API->>Duitku: ProcessDuitkuPaymentAction -> createInvoice()
    Duitku-->>API: payment_url, reference, va_number / qr_string
    API-->>SF: 201 Created + OrderResource + payment_url
    SF->>User: Redirect ke Duitku payment_url (atau buka modal bayar)
    Duitku->>API: POST /webhooks/duitku (Callback)
    API->>DB: HandleDuitkuCallbackAction: verifikasi signature & amount
    API->>DB: Update Payment=paid, Order.payment_status=paid, order_status=processing
```

**Catatan Implementasi Aktual:**
- Di `storefront/src/app/checkout/_hooks/useCheckoutSubmit.ts`, jika `POST /orders/checkout` gagal, UI tetap membuka modal pembayaran dan dapat memanggil `CartContext.createOrder()` yang membuat `OrderReceipt` lokal (`ORD-YYYY-XXXXXX`) tanpa order di server.
- Di `backoffice/app/Actions/Payment/HandleDuitkuCallbackAction.php`, saat callback berstatus gagal, `reserved` stock **tidak** otomatis dilepas (stok tetap tertahan sampai order dibatalkan secara manual via `UpdateOrderStatusAction`).

---

## 2. Alur Fulfillment, Pengiriman (Biteship) & Penyelesaian Order

```mermaid
flowchart TD
    A["Order Paid (order_status=processing, fulfillment=unfulfilled)"] --> B["Admin di Backoffice (/orders)"]
    B -->|Auto-AWB| C["CreateBiteshipShipmentAction"]
    C --> D["BiteshipService::createOrder()"]
    D --> E["Simpan Shipment (waybill_id, status=confirmed)"]
    E --> F["FulfillStockAction: kurangi on_hand & reserved + StockMovement::Fulfilled"]
    F --> G["Update Order fulfillment_status=fulfilled"]
    G --> H["Update Otomatis via Webhook (/webhooks/biteship) atau Cron (logistics:sync-active)"]
    H -->|Status Delivered| I["Update Shipment=delivered, Order fulfillment=delivered, order_status=completed"]
    I --> J["Update Customer total_orders_count & total_spend_amount"]
```

- **Pencetakan Label:** Admin dapat mencetak label pengiriman melalui `GET /orders/{order}/shipping-label` (`ShippingLabelController@print`) yang menyertakan barcode Code 128 (`Code128BarcodeGenerator`).
- **Pelacakan Pelanggan:** Pelanggan dapat melacak via `storefront` (`/track` -> `GET /api/v1/orders/{order_number}`) atau langsung via `backoffice` (`/track/{order_number?}`).

---

## 3. Alur Ulasan Produk & Rating

1. Pelanggan terautentikasi membuka halaman `/products/[id]` atau `/account` di `storefront/`.
2. `SubmitReviewModal.tsx` mengirim `POST /api/v1/products/{id}/reviews`.
3. `ProductReviewController@store` memvalidasi bahwa customer aktif, memiliki order yang sudah `paid` untuk produk tersebut (`is_verified_purchase`), dan belum pernah mereview produk yang sama.
4. `ProductReview::boot()` memicu `$review->product?->recalculateRating()` pada event `saved` dan `deleted` untuk memperbarui `products.rating` dan `products.review_count`.

---

## 4. Alur Pembelian via Landing Page (Terpisah)

Pada `landingpage/` (`src/pages/index.astro`), tidak ada keranjang maupun checkout API. Seluruh CTA produk/koleksi/header mengarahkan pengguna ke WhatsApp Concierge (`https://wa.me/6281234567890`).
