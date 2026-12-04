# Authentication and Authorization

> **Status Validitas:** Terverifikasi terhadap `backoffice/config/auth.php`, `backoffice/app/Policies/UserPolicy.php`, `backoffice/app/Enums/UserRole.php`, `backoffice/app/Http/Controllers/Api/V1/CustomerAuthController.php`, dan `storefront/src/context/AuthContext.tsx` pada `2026-12-04`.

---

## 1. Arsitektur Dual-Guard di Backoffice (`config/auth.php`)

Backoffice memisahkan identitas **Staff/Admin** dan **Pelanggan**:

| Guard | Driver | Provider & Model | Pengunaan Utama |
|---|---|---|---|
| `web` | `session` | `users` -> `App\Models\User` | Login dashboard Livewire (`routes/web.php`), `AuthenticateUserAction`. |
| `customer` | `session` | `customers` -> `App\Models\Customer` | Sesi customer (dipakai saat `google()` login dan resolusi auth di `CustomerAuthController`). |

---

## 2. Autentikasi & Otorisasi Staff (`backoffice/`)

- **Login (`App\Livewire\Auth\Login` & `AuthenticateUserAction`):**
  - Rate limit: 5 percobaan per 60 detik.
  - Memeriksa `User::is_active === true` dan mencatat `last_login_at`.
- **Role Enum (`App\Enums\UserRole`):**
  - `admin` (`Super Admin`), `manager` (`Operations Manager`), `warehouse_staff` (`Warehouse Staff`), `customer_service` (`Customer Service`).
  - Helper: `canManageStaff()`, `canManageCatalog()`, `canManageInventory()`, `canManageOrders()`.
- **Policy (`App\Policies\UserPolicy`):**
  - Mengatur `viewAny`, `view`, `create`, `update`, `manageAccess`, `delete` pada model `User`.
- **GAP KRITIS (Terverifikasi):**
  - `routes/web.php` hanya menggunakan `middleware('auth')`. `UserPolicy` maupun `UserRole::canManage*()` **tidak dipanggil** pada rute atau komponen Livewire (Catalog, Finance, Marketing, Inventory, Orders), sehingga seluruh staff yang login dapat mengakses modul tersebut.

---

## 3. Autentikasi Pelanggan (`backoffice/` + `storefront/`)

### Alur Login & Registrasi
1. **Email/Password:** `storefront` (`AuthContext.tsx`) memanggil `GET /sanctum/csrf-cookie` lalu `POST /api/v1/customers/login` atau `/register`.
2. **Google OAuth:** `storefront` (`AuthGateway.tsx` + `@react-oauth/google`) mengirim Google ID Token ke `POST /api/v1/customers/google`. Backoffice memverifikasi token lewat `GoogleIdentityVerifier` (`Google_Client::verifyIdToken` + fallback `tokeninfo`), lalu `AuthenticateGoogleCustomerAction` menautkan berdasarkan `google_id` atau `email` (atau membuat customer baru) dan login ke guard `customer`.

### Mekanisme Token Aktual
- **Bukan Sanctum `personal_access_tokens`:** `CustomerAuthController` menghasilkan string acak `'mlg_cust_' . Str::random(40)` dan menyimpannya secara plaintext di kolom `customers.remember_token`.
- **Penyimpanan di Storefront:** `AuthContext.tsx` menyimpan token di `localStorage` (`malega_customer_token`) dan profil di `malega_customer_data`, lalu mengirim header `Authorization: Bearer <token>` disertai `credentials: 'include'`.
- **GAP KEAMANAN (Terverifikasi):**
  1. Token `remember_token` tidak di-hash di DB dan disimpan di `localStorage` (rentan jika terjadi XSS).
  2. `AuthContext.tsx` tidak menghapus `malega_customer_token` dari `localStorage` ketika `GET /customers/me` gagal/expired.
  3. `CustomerAuthController::me()` & `orders()` otomatis mengklaim `Order` berdasarkan kesamaan `phone` alamat pengiriman tanpa verifikasi kepemilikan nomor telepon.
