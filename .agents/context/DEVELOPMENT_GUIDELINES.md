# Development Guidelines

> **Status Validitas:** Terverifikasi terhadap konfigurasi proyek, `composer.json`, `package.json`, dan `backoffice/.agent/` pada `2026-12-04`.

---

## 1. Menjalankan Lingkungan Lokal

### A. Backoffice (`backoffice/`)
- **Server:** `php artisan serve` (default `http://localhost:8000`) + `npm run dev` (Vite) atau `npm run serv` (`concurrently` menjalankan Vite + `php artisan serve`).
- **Setup Awal (`composer.json`):** `composer setup` (install deps, copy `.env`, generate key, migrate, `npm install`, `npm run build`).
- **Testing:** `php artisan test` (menggunakan `phpunit.xml` dengan `sqlite` `:memory:`).
- **Code Style:** `vendor/bin/pint` (`laravel/pint` ^1.27).
- **Scheduler Lokal (Opsional untuk sync resi):** `php artisan schedule:work` atau `php artisan logistics:sync-active`.

### B. Storefront (`storefront/`)
- **Development:** `npm run dev` (`next dev`, port `3000`).
- **Production Preview:** `npm run build` lalu `npm run start` (`next start -p 3100`).
- **Linting:** `npm run lint` (`eslint`).
- **Environment Variables Penting:**
  - Pastikan `NEXT_PUBLIC_API_URL` dan `NEXT_PUBLIC_BACKEND_API_URL` diset seragam ke `http://127.0.0.1:8000/api/v1` (atau URL API produksi) karena beberapa file membaca env variable yang berbeda.
  - Set `NEXT_PUBLIC_GOOGLE_CLIENT_ID` jika ingin mengaktifkan tombol Google OAuth.

### C. Landingpage (`landingpage/`)
- **Development:** `npm run dev` (`astro dev`, port `4321`).
- **Build & Preview:** `npm run build` lalu `npm run preview`.
- **Node Version:** Wajib `>=22.12.0` (`package.json`).

---

## 2. Aturan Arsitektur & Perubahan Kode

1. **Backoffice (`backoffice/`):**
   - Ikuti pedoman internal di `backoffice/.agent/` (khususnya `05-laravel/`, `06-livewire/`, `07-database/`, `09-security/`).
   - Jangan taruh mutasi bisnis atau mutasi stok langsung di Controller atau komponen Livewire; gunakan kelas di `app/Actions/<Domain>/` dengan `DB::transaction()` dan `lockForUpdate()` untuk stok.
   - Setiap perubahan pada kontrak JSON di `app/Http/Resources/V1/*` wajib diperiksa dampaknya terhadap `storefront/src/types/index.ts` dan `storefront/src/lib/api.ts`.
2. **Storefront (`storefront/`):**
   - Jangan bergantung pada data fallback statis (`src/data/products.ts`, `src/data/katalog.ts`) untuk logika mutasi/checkout.
   - Selalu perlakukan harga, ongkir, dan diskon di frontend sebagai estimasi tampilan; otoritas perhitungan akhir ada di `CreateOrderAction` Backoffice.
3. **Landingpage (`landingpage/`):**
   - Seluruh data saat ini statis di `src/data/*.ts`. Perubahan konten editorial atau link CTA (mis. menghubungkan ke `storefront`) harus memperbarui `src/data/navigation.ts`, `src/data/products.ts`, dan komponen di `src/components/home/`.
4. **Keamanan & Rahasia:**
   - Jangan pernah membaca, menyalin, atau melakukan commit file `.env`, `.env.local`, `.env.production`, atau kredensial/API key.
