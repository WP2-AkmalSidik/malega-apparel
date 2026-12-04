# API and Integration Context

> **Status Validitas:** Terverifikasi terhadap `backoffice/routes/api.php`, `backoffice/app/Http/Controllers/Api/V1/*`, `backoffice/app/Services/*`, dan `storefront/src/lib/api.ts` pada `2026-12-04`.

---

## 1. Peta Endpoint REST API (`backoffice/routes/api.php`)

Seluruh endpoint berada di bawah prefix `/api/v1` (kecuali `/api/user` yang memakai `auth:sanctum` dan `/sanctum/csrf-cookie`).

### A. Catalog & Reviews
| Method | Endpoint | Controller | Auth / Throttle | Konsumen di `storefront/` |
|---|---|---|---|---|
| `GET` | `/api/v1/categories` | `CategoryController@index` | Public | Tidak dipakai langsung |
| `GET` | `/api/v1/collections` | `CollectionController@index` | Public | `fetchCollectionsFromApi()` |
| `GET` | `/api/v1/collections/{slug}` | `CollectionController@show` | Public | `fetchCollectionDetailFromApi()` |
| `GET` | `/api/v1/products` | `ProductController@index` | Public | `fetchProductsFromApi()`, `SearchModal` |
| `GET` | `/api/v1/products/{slug}` | `ProductController@show` | Public | `fetchProductDetailFromApi()` |
| `GET` | `/api/v1/products/{id}/reviews` | `ProductReviewController@index` | Public | `ProductReviews.tsx` |
| `POST` | `/api/v1/products/{id}/reviews` | `ProductReviewController@store` | Customer Bearer/Guard, `throttle:15,1` | `SubmitReviewModal.tsx` |

### B. Orders, Shipping, Payments & Vouchers
| Method | Endpoint | Controller | Auth / Throttle | Konsumen di `storefront/` |
|---|---|---|---|---|
| `POST` | `/api/v1/shipping/rates` | `ShippingController@rates` | Public | `useShippingRates` (`fetchShippingRatesFromApi`) |
| `GET` | `/api/v1/payments/methods` | `PaymentController@methods` | Public | `usePaymentMethods` (`fetchPaymentMethodsFromApi`) |
| `GET` | `/api/v1/vouchers/public` | `VoucherController@publicList` | Public | `CartContext`, `Navbar.tsx` |
| `POST` | `/api/v1/vouchers/validate` | `VoucherController@validateCode` | Public, `throttle:30,1` | `useCheckoutForm` (`validateVoucherApi`) |
| `POST` | `/api/v1/orders/checkout` | `OrderController@checkout` | Optional Customer Bearer, `throttle:15,1` | `useCheckoutSubmit` |
| `GET` | `/api/v1/orders/{order_number}` | `OrderController@track` | Public (PII masked jika non-owner/admin), `throttle:60,1` | `useOrderConfirmation`, `useTracking`, `AccountTracking` |
| `POST` | `/api/v1/payments/invoice` | `PaymentController@createInvoice` | Public (`return_url` host whitelist), `throttle:30,1` | `useTracking`, `useAccount` |
| `GET` | `/api/v1/payments/status/{order_number}` | `PaymentController@status` | Public, `throttle:60,1` | Cek status live Duitku |

### C. Customer Auth, Profile & Loyalty
| Method | Endpoint | Controller | Auth / Throttle | Konsumen di `storefront/` |
|---|---|---|---|---|
| `POST` | `/api/v1/customers/register` | `CustomerAuthController@register` | Public, `throttle:10,1` | `AuthContext.register` |
| `POST` | `/api/v1/customers/login` | `CustomerAuthController@login` | Public, `throttle:10,1` | `AuthContext.login` |
| `POST` | `/api/v1/customers/google` | `CustomerAuthController@google` | Public (ID token verified), `throttle:15,1` | `AuthContext.loginWithGoogle` |
| `POST` | `/api/v1/customers/logout` | `CustomerAuthController@logout` | Customer Bearer/Guard | `AuthContext.logout` |
| `GET` | `/api/v1/customers/me` | `CustomerAuthController@me` | Customer Bearer/Guard | `AuthContext` (mount check) |
| `PUT` | `/api/v1/customers/profile` | `CustomerAuthController@updateProfile` | Customer Bearer/Guard | `AuthContext.updateProfile`, `AddressBook` |
| `POST` | `/api/v1/customers/wishlist` | `CustomerAuthController@syncWishlist` | Customer Bearer/Guard | Tersedia di backend |
| `GET` | `/api/v1/customers/orders` | `CustomerAuthController@orders` | Customer Bearer/Guard | `OrderHistory.tsx` |
| `GET` | `/api/v1/customers/reviews` | `ProductReviewController@customerReviews` | Customer Bearer/Guard | Tersedia di backend |
| `GET` | `/api/v1/membership-tiers` | `MembershipTierController@index` | Public | Tersedia di backend |

### D. Webhooks (Server-to-Server)
| Method | Endpoint | Controller | Mekanisme Verifikasi |
|---|---|---|---|
| `POST` | `/api/v1/webhooks/duitku` | `DuitkuWebhookController@handle` | HMAC-SHA256 (utama) atau MD5 (fallback) di `HandleDuitkuCallbackAction` |
| `POST` | `/api/v1/webhooks/biteship` | `BiteshipWebhookController@handle` | Header secret jika `config('biteship.webhook_secret')` terisi (kosong by default!) |

---

## 2. Integrasi Pihak Ketiga

1. **Duitku Payment Gateway v2 (`backoffice/app/Services/Payment/DuitkuService.php`):**
   - `createInvoice()`: `POST` ke endpoint Duitku dengan signature HMAC-SHA256 (`merchantCode + merchantOrderId + paymentAmount`).
   - `getPaymentMethods()`: Signature SHA-256; memiliki fallback channel hardcoded jika gagal.
   - `checkTransactionStatus()`: Signature MD5.
2. **Biteship Logistics API v1 (`backoffice/app/Services/Logistics/BiteshipService.php`):**
   - `checkRates()`, `createOrder()`, `getOrder()`, `getTracking()`, `cancelOrder()`.
   - Fallback rate lokal tersedia di `ShippingController@rates` jika API key tidak ada atau request gagal.
   - Sinkronisasi berkala berjalan setiap 30 menit melalui `logistics:sync-active` (`routes/console.php`).
3. **Google Identity (`backoffice/app/Services/Auth/GoogleIdentityVerifier.php` + `storefront/src/providers/GoogleAuthProvider.tsx`):**
   - Storefront menggunakan `@react-oauth/google` untuk memperoleh Google `credential` (ID token), mengirimkannya ke `POST /api/v1/customers/google`, lalu Backoffice memverifikasi via `Google_Client::verifyIdToken()` (fallback `oauth2.googleapis.com/tokeninfo`).

---

## 3. Ketidakkonsistenan Konfigurasi API Base di Storefront

Terverifikasi adanya 3 pola berbeda untuk menentukan `API_BASE` di `storefront/`:
1. `src/lib/api.ts`: `NEXT_PUBLIC_BACKEND_API_URL || NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api/v1'`
2. `src/app/checkout/_hooks/useCheckoutSubmit.ts`: hanya `NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000/api/v1'`
3. `src/context/AuthContext.tsx`, `ProductReviews.tsx`, `SubmitReviewModal.tsx`: `NEXT_PUBLIC_BACKEND_API_URL || 'https://malega.my.id/api/v1'` (mengabaikan `NEXT_PUBLIC_API_URL`)
4. `useOrderConfirmation.ts`, `useTracking.ts`, `Navbar.tsx`, `SearchModal.tsx`: `NEXT_PUBLIC_API_URL || 'https://malega.my.id/api/v1'`
