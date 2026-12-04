# Tech Stack

> **Status Validitas:** Terverifikasi terhadap `composer.json`, `package.json`, dan file konfigurasi masing-masing sistem pada `2026-12-04`.

---

## 1. Backoffice (`backoffice/`)

| Layer | Teknologi & Versi (Terverifikasi) | Sumber Bukti |
|---|---|---|
| Bahasa & Runtime | PHP `^8.3` | `backoffice/composer.json` |
| Framework Backend | `laravel/framework: ^13.17` | `backoffice/composer.json` |
| Fullstack UI | `livewire/livewire: ^4.4` | `backoffice/composer.json` |
| API Auth Package | `laravel/sanctum: ^4.0` (terpasang; rute customer memakai token kustom + session guard) | `backoffice/composer.json`, `config/sanctum.php` |
| Google Identity SDK | `google/apiclient: ^1.1` | `backoffice/composer.json` |
| Frontend Build & CSS | Vite `^8.0.0`, `laravel-vite-plugin: ^3.1`, `tailwindcss: ^4.0.0`, `@tailwindcss/vite: ^4.0.0` | `backoffice/package.json`, `vite.config.js` |
| Database | Default `.env.example`: `sqlite`; didukung & didokumentasikan untuk MySQL | `backoffice/.env.example`, `phpunit.xml` (`:memory:`) |
| Testing & Code Style | `phpunit/phpunit: ^12.5.12`, `mockery/mockery: ^1.6`, `laravel/pint: ^1.27` | `backoffice/composer.json` |
| Integrasi Eksternal | Duitku Payment Gateway v2 (HTTP + HMAC-SHA256/SHA-256/MD5), Biteship Logistics v1 (HTTP) | `config/duitku.php`, `config/biteship.php` |

---

## 2. Storefront (`storefront/`)

| Layer | Teknologi & Versi (Terverifikasi) | Sumber Bukti |
|---|---|---|
| Framework | `next: 16.3.2` (App Router) | `storefront/package.json` |
| UI Library | `react: 19.2.8`, `react-dom: 19.2.8` | `storefront/package.json` |
| Bahasa | `typescript: ^5` (`strict: true`, target `ES2017`) | `storefront/package.json`, `tsconfig.json` |
| Styling | `tailwindcss: ^4`, `@tailwindcss/postcss: ^4` | `storefront/package.json`, `postcss.config.mjs` |
| Icons | `lucide-react: ^1.33.0` | `storefront/package.json` |
| Google OAuth Client | `@react-oauth/google: ^0.13.5` | `storefront/package.json` |
| Linting | `eslint: ^9`, `eslint-config-next: 16.3.2` | `storefront/package.json`, `eslint.config.mjs` |
| Runtime Scripts | `dev` (`next dev`, port 3000 default), `start` (`next start -p 3100`) | `storefront/package.json` |

---

## 3. Storefront v2 (`storefront-v2/`)

| Layer | Teknologi & Versi (Terverifikasi) | Sumber Bukti |
|---|---|---|
| Framework | `next: 16.4.6` (App Router, `cacheComponents`, `partialPrefetching`) | `storefront-v2/package.json`, `next.config.ts` |
| UI Library | `react: 19.3.0`, `react-dom: 19.3.0` | `storefront-v2/package.json` |
| Data Fetching & State | `@tanstack/react-query: ^5.108.4`, `zustand: ^5.1.0` | `storefront-v2/package.json` |
| Styling | `tailwindcss: 4.3.3`, `@tailwindcss/turbopack: 4.3.3` | `storefront-v2/package.json`, `next.config.ts` |
| Bahasa & Linting | `typescript: ^5` (`strict: true`), `eslint: ^9`, `eslint-config-next: 16.4.6` | `storefront-v2/package.json`, `tsconfig.json` |

---

## 4. Landingpage (`landingpage/`)

| Layer | Teknologi & Versi (Terverifikasi) | Sumber Bukti |
|---|---|---|
| Framework | `astro: ^7.2.4` (Static Site Generation default) | `landingpage/package.json`, `astro.config.mjs` |
| Styling | `tailwindcss: ^4.3.3`, `@tailwindcss/vite: ^4.3.3` | `landingpage/package.json`, `astro.config.mjs` |
| Bahasa | TypeScript (`extends astro/tsconfigs/strict`) | `landingpage/tsconfig.json` |
| Node Requirement | `>=22.12.0` | `landingpage/package.json` |
| Runtime Scripts | `dev` (`astro dev`, port 4321 default), `build`, `preview` | `landingpage/package.json` |
