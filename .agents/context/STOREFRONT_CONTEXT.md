# Storefront Context (`storefront/`)

> **Status Validitas:** Terverifikasi terhadap source code aktual pada `2026-12-04`.

---

## 1. Peran & Arsitektur Frontend

`storefront/` adalah aplikasi **e-commerce pelanggan** berbasis **Next.js 16.3.2 (App Router)**, **React 19.2.8**, dan **TypeScript 5**. Aplikasi ini berkomunikasi dengan `backoffice/` melalui REST API `/api/v1/*`, namun dilengkapi **static fallback** di `src/data/products.ts` dan `src/data/katalog.ts` agar UI tetap dapat dirender jika API tidak tersedia.

- **Provider Hierarchy (`src/app/layout.tsx`):**
  `GoogleAuthProvider` (`@react-oauth/google`) -> `AuthProvider` -> `WishlistProvider` -> `CartProvider` -> `FlyToCartProvider`.
- **Global Shell (`src/app/layout.tsx`):** `Navbar`, `<main>{children}</main>`, `CartDrawer`, `WishlistModal`, `FlyToCartAnimation`, `Footer`.

---

## 2. Peta Routes & Halaman (`src/app/`)

| Route | Tipe Rendering | File Utama | Tanggung Jawab & Sumber Data |
|---|---|---|---|
| `/` | SSR (`revalidate = 0`) | `src/app/page.tsx`, `_components/StoreHomeClient.tsx` | Katalog utama dengan filter kategori/ukuran/sortir (`useProductFilter`). Memanggil `fetchProductsFromApi({ perPage: 100 })`. |
| `/products` | Server Redirect | `src/app/products/page.tsx` | Langsung `redirect('/')`. |
| `/products/[id]` | SSR (`revalidate = 0`) | `src/app/products/[id]/page.tsx`, `ProductDetailClient.tsx` | Detail produk, galeri, selector warna/ukuran, `SizeChartModal`, `ProductSpecifications`, `ProductReviews` (`GET /products/{id}/reviews`), `SubmitReviewModal`, `RelatedProducts`. |
| `/katalog` | SSR (`revalidate = 0`) | `src/app/katalog/page.tsx`, `KatalogIndexClient.tsx` | Indeks koleksi lookbook (`fetchCollectionsFromApi()`), filter season & search. |
| `/katalog/[slug]` | SSR (`revalidate = 0`) | `src/app/katalog/[slug]/page.tsx`, `KatalogDetailClient.tsx` | Detail koleksi lookbook + produk terkait (`fetchCollectionDetailFromApi(slug)`). |
| `/checkout` | Client | `src/app/checkout/page.tsx`, `_components/CheckoutContent.tsx` | Form alamat, cek ongkir (`useShippingRates` -> `POST /shipping/rates`), metode bayar (`usePaymentMethods` -> `GET /payments/methods`), voucher (`VoucherModal` -> `POST /vouchers/validate`), submit (`useCheckoutSubmit` -> `POST /orders/checkout`). |
| `/order-confirmation` | Client (`Suspense`) | `src/app/order-confirmation/page.tsx`, `ConfirmationContent.tsx` | Nota resmi & timeline. Mengambil `GET /orders/{code}` -> fallback `CartContext.lastOrder` -> fallback `mockOrderConfirmation`. |
| `/track` | Client (`Suspense`) | `src/app/track/page.tsx`, `TrackingContent.tsx` | Pelacakan resi & order (`useTracking`). Mengambil `GET /orders/{term}`, fallback `createFallbackOrder` untuk prefix `MLG-`/`WYB-`/`JNE-`, serta tombol bayar ulang (`POST /payments/invoice`). |
| `/account` & `/login` | Client (`Suspense`) | `src/app/account/page.tsx`, `src/app/login/page.tsx` | Jika belum login: `AuthGateway` (Login, Register, Google OAuth). Jika sudah login: `MemberHeader` (`TierBenefitsModal`), `OrderHistory`, `AccountTracking`, `AddressBook`, `AccountSettings`. |
| `/favorites` | Client | `src/app/favorites/page.tsx` | Daftar produk wishlist dari `WishlistContext`. |

---

## 3. State Management (`src/context/`)

1. **`AuthContext.tsx`:** Menyimpan `customer` (`malega_customer_data`) dan `token` (`malega_customer_token`) di `localStorage`. Melakukan verifikasi sesi saat mount via `GET /customers/me`, serta CSRF handshake `GET /sanctum/csrf-cookie` sebelum login/register/Google OAuth.
2. **`CartContext.tsx`:** Menyimpan `cart` di `localStorage` (`malega_cart`) dan `instantBuyItem` di `sessionStorage` (`malega_instant_buy`). Menghitung `subtotal`, `shippingDiscount`, `productDiscount`, `serviceFee` (`Rp 1.000` jika `subtotal > 0`), dan `grandTotal`. Memuat voucher publik dari `GET /vouchers/public`.
3. **`WishlistContext.tsx`:** Menyimpan `StoredWishlistItem[]` di `localStorage` (`malega_wishlist_v2`).
4. **`FlyToCartContext.tsx`:** Mengelola state animasi terbang thumbnail produk ke `#navbar-bag-button`.

---

## 4. Perilaku Fallback & Catatan Penting

- **Fallback API:** Semua fungsi di `src/lib/api.ts` menangkap error/non-OK response secara diam-diam dan mengembalikan data statis (`productsCatalog`, `katalogCollections`, `shippingCouriers`, `paymentGateways`, `availableVouchers`).
- **Pre-applied Vouchers:** `availableVouchers` di `src/data/products.ts` menandai `MALEGAVIP15` dan `FREESHIPXTRA` dengan `applied: true` sejak awal.
- **Silent Checkout Failure:** Pada `useCheckoutSubmit.ts`, jika `POST /orders/checkout` gagal, UI tetap membuka modal pembayaran dan dapat menghasilkan `OrderReceipt` lokal (`ORD-YYYY-XXXXXX`) melalui `CartContext.createOrder()` tanpa order tercatat di Backoffice.
