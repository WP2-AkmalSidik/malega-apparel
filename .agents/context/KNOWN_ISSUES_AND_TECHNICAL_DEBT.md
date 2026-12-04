# Known Issues & Technical Debt

> **Status Validitas:** Terverifikasi terhadap source code aktual pada `2026-12-04`. Setiap item dilengkapi referensi file/simbol spesifik.

---

## 1. Risiko Keamanan & Bug Kritis (Prioritas Tinggi)

### Backoffice (`backoffice/`)
1. **RBAC Staff Belum Ditegakkan pada Routes/Livewire (`routes/web.php`):**
   - `App\Policies\UserPolicy` dan `App\Enums\UserRole::canManage*()` tersedia, namun `routes/web.php` hanya menerapkan `middleware('auth')`. Role `warehouse_staff` atau `customer_service` secara teknis masih bisa mengakses rute Finance, Marketing, dan Catalog.
2. **Potensi Pembajakan Riwayat Order via Nomor Telepon (`CustomerAuthController.php:152-159, 273-280`):**
   - Method `me()` dan `orders()` melakukan `Order::whereHas('address', ... where('phone', $customer->phone))->update(['customer_id' => $customer->id])`. Karena `updateProfile()` mengizinkan perubahan `phone` tanpa verifikasi OTP/keunikan, dan `customers.email` tidak unique di migrasi, akun lain berisiko mengklaim order milik pelanggan lain.
3. **Bearer Token Disimpan Plaintext di `customers.remember_token` (`CustomerAuthController.php`):**
   - Alih-alih menggunakan Sanctum `personal_access_tokens` (SHA-256 hashed), token `'mlg_cust_...'` disimpan langsung di `customers.remember_token`.
4. **Silent Variant Fallback pada Checkout (`CreateOrderAction.php:110-113`):**
   - Jika `variant_id` dan `sku` tidak ditemukan, kode melakukan fallback ke `ProductVariant::where('is_active', true)->first()` alih-alih melempar `ValidationException`, berisiko menagih dan mengirim varian yang salah.
5. **Biteship Webhook Secret Opsional (`BiteshipWebhookController.php:18`):**
   - Jika `config('biteship.webhook_secret')` kosong (default di `config/biteship.php:14`), autentikasi webhook dilewati sepenuhnya.
6. **Bug Pencatatan History & Stok saat Payment Gagal (`HandleDuitkuCallbackAction.php:129-136`):**
   - `$order->payment_status` diubah ke `Failed` sebelum membaca nilai `from_status`, sehingga history mencatat `'failed' -> 'failed'`. Selain itu, stok yang di-`reserved` tidak otomatis dilepas saat pembayaran gagal.

### Storefront (`storefront/`)
7. **Silent Failure & Fake Order pada Checkout (`useCheckoutSubmit.ts:156-169`):**
   - Jika `POST /orders/checkout` gagal atau melempar network error, `handleProceedPayment` tetap menyetel `showPaymentModal = true`, sehingga user dapat menekan tombol konfirmasi dan membuat order lokal palsu (`ORD-YYYY-XXXXXX`) via `CartContext.createOrder()` tanpa ada order di database Backoffice.
8. **Ketidakkonsistenan `API_BASE` Fallback (`src/lib/api.ts` vs `AuthContext.tsx` vs `useCheckoutSubmit.ts`):**
   - Sebagian file memprioritaskan `NEXT_PUBLIC_BACKEND_API_URL` dengan fallback `https://malega.my.id/api/v1`, sebagian `NEXT_PUBLIC_API_URL` dengan fallback `http://127.0.0.1:8000/api/v1`, atau `https://malega.my.id/api/v1`. Ini sangat rawan menyebabkan split-brain environment saat dev/staging.
9. **Token Tidak Dibersihkan saat Sesi Invalid (`AuthContext.tsx:50-64`):**
   - Jika `GET /customers/me` gagal atau mengembalikan `!resData.success`, `malega_customer_token` di `localStorage` tidak dihapus.
10. **Open Redirect Potensial pada `payment_url` (`useCheckoutSubmit.ts:146`, `useTracking.ts:52`, `useAccount.ts:72`):**
    - `window.location.href = data.payment_url` dijalankan langsung dari respons API tanpa validasi domain/skema URL di klien.

---

## 2. Technical Debt & Ketidakkonsistenan Implementasi

### Cross-System & Contracts
- **Parameter Query Public Tracking Tidak Cocok:** `CustomerAuthController.php:318` menghasilkan URL `/track?order={order_number}`, sementara `OrderTracking.php:18` membaca `#[Url(as: 'q')]`.
- **Service Fee Tidak Konsisten:** `CartContext.tsx` menghitung `serviceFee = 1000` jika `subtotal > 0`, sedangkan `CreateOrderAction.php:145` memakai `service_fee` dari input klien (default `0`).
- **Pre-applied Vouchers di Storefront:** `availableVouchers` di `storefront/src/data/products.ts` menandai `MALEGAVIP15` dan `FREESHIPXTRA` sebagai `applied: true` secara default.
- **CartDrawer Variant Editor Statis (`CartDrawer.tsx:72`):** Mencari varian dari `productsCatalog` statis, sehingga gagal untuk produk yang hanya ada di API Backoffice.
- **Hardcoded Shipping Weight & VA:** `useShippingRates.ts` men-hardcode berat item `350`g; `src/lib/api.ts:439` men-hardcode `accountNumber: '8271081234567890'` untuk semua channel VA Duitku.
- **Mock Data Leakage:** `/order-confirmation` menampilkan `mockOrderConfirmation` ("Budi Santoso") jika dibuka tanpa parameter valid; `/track` menghasilkan data sintetis `createFallbackOrder` untuk prefix `MLG-`/`WYB-`/`JNE-`.

### Backoffice Internal Debt
- **`OrderSeeder.php` SKU Mismatch:** `DatabaseSeeder` memanggil `StorefrontCatalogSeeder`, namun `OrderSeeder` mencari SKU milik `CatalogSeeder`, sehingga `OrderSeeder` selalu return early.
- **Performa Query:** `Dashboard.php:48` memanggil `InventoryItem::all()->sum(...)`; `OrderIndex.php:541` memuat semua varian aktif setiap render; `CollectionResource.php:42` berpotensi N+1 jika `products_count` tidak di-eager-load.
- **Inkonsistensi Path Gambar:** `ProductIndex.php` menambah prefix `storage/` pada varian tetapi tidak pada `featured_image`, sementara `ProductVariantResource` tidak membungkus path relatif dengan `asset()`.
- **Update Membership Tier Otomatis Tidak Terpanggil:** `UpdateOrderStatusAction` menambah `total_spend_amount` saat `Completed`, namun tidak memanggil `$customer->updateMembershipTier()`.
- **Dead/Outdated Status Check:** `CustomerAuthController::me()` memeriksa `whereIn('payment_status', ['paid', 'completed'])`, padahal `PaymentStatus` enum tidak memiliki case `completed`.

### Landingpage Technical Debt (`landingpage/`)
- **Terisolasi Total:** Belum ada link ke `storefront/` maupun integrasi API ke `backoffice/`.
- **Form Newsletter Non-Fungsional (`Newsletter.astro`):** Hanya memanipulasi DOM lokal tanpa backend/endpoint.
- **Placeholder Links & Assets:** 6/8 produk di `src/data/products.ts` dan beberapa link footer menggunakan `href="#"`; nomor WhatsApp placeholder `6281234567890`; `ArrowLink.astro` tidak terpakai; `README.md` masih template bawaan Astro.

### Storefront v2 Technical Debt & Gaps (`storefront-v2/`)
- **Belum Terintegrasi ke `backoffice/`:** Menggunakan local mock API (`/api/v1/products`, `/api/v1/orders`) dengan kontrak DTO dan endpoint berbeda dari `backoffice/routes/api.php`.
- **Inkonsistensi Mata Uang vs Logistik:** Harga katalog, ongkir, add-on (`$3`/`$5`), dan gratis ongkir (`$250`) memakai **USD (`$`)**, sedangkan alamat, provinsi, kurir (JNE/SiCepat/J&T), dan channel pembayaran (VA BCA/Mandiri/QRIS) memakai **Indonesia**.
- **State Order Server Volatil:** `getServerOrderStore()` (`src/app/api/v1/orders/route.ts`) memakai `Map` in-memory di `globalThis` (hilang saat restart server).
- **Fitur Belum Tersedia vs `storefront/`:** Tidak ada auth/Google OAuth, Duitku, Biteship, reviews, wishlist, voucher dinamis, atau membership tier; promo `"MALEGA10"` di-hardcode di 3 file.
- **Detail UI Minor:** `DesktopRailStorefront` dan `MobileProductSheet` menampilkan `product.price` alih-alih `variant.priceOverride ?? product.price` (meski `addToBag` memakai `priceOverride`).

---

## 3. Gap Analisis (Belum Dapat Diverifikasi Penuh)

- Nilai konfigurasi runtime aktual di file `.env`, `.env.local`, dan `.env.production` tidak dibaca sesuai aturan keamanan rahasia.
- Perilaku runtime integrasi live ke API eksternal Duitku, Biteship, dan Google OAuth tidak dapat diuji secara live (sandbox/network), hanya diverifikasi melalui kode dan unit/feature tests.
- Hasil eksekusi `npm run lint` / `npm run build` di `storefront/` dan `astro build` di `landingpage/` belum dijalankan pada sesi ini.
