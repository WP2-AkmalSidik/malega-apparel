# Project Overview: Malega Apparel

> **Status Validitas:** Terverifikasi terhadap source code aktual pada `2026-12-04`.
> **Sumber Kebenaran:** Source code di `backoffice/`, `landingpage/`, dan `storefront/`, bukan hanya `README.md` atau dokumen perencanaan lama.

---

## 1. Ringkasan Eksekutif

**Malega Apparel** adalah ekosistem perangkat lunak e-commerce fashion/apparel yang terdiri dari tiga aplikasi independen dalam satu monorepo/multi-project workspace (`c:\laragon\www\malega-apparel`):

| Sistem | Direktori | Peran Aktual (Terverifikasi) | Teknologi Utama |
|---|---|---|---|
| **Backoffice** | `backoffice/` | Sistem administrasi internal (Livewire) **sekaligus** Backend API Server (`/api/v1/*`) & Webhook receiver untuk Storefront, Payment, dan Logistics. | Laravel 13.17 (`^13.17`), Livewire 4.4 (`^4.4`), PHP 8.3+, Tailwind CSS 4, SQLite/MySQL |
| **Storefront** | `storefront/` | Aplikasi e-commerce pelanggan (katalog, detail produk, lookbook, keranjang, checkout, tracking resi, portal member & ulasan). Mengonsumsi `/api/v1/*` dari Backoffice dengan fallback data statis. | Next.js 16.3.2 (App Router), React 19.2.8, TypeScript 5, Tailwind CSS 4 |
| **Storefront v2 (Kandidat)** | `storefront-v2/` | Kandidat alternatif storefront dengan UX *Wardrobe Rail* interaktif (desktop & mobile coverflow). Saat ini **100% standalone** dengan local Next.js mock API (`/api/v1/*`), data USD, dan simulasi order in-memory/`localStorage` (belum terhubung ke Backoffice). | Next.js 16.4.6 (App Router), React 19.3.0, TanStack Query 5, Zustand 5, Tailwind CSS 4.3.3 |
| **Landingpage** | `landingpage/` | Situs editorial & brand storytelling satu halaman (`/`). **Tidak** terhubung ke API Backoffice maupun URL Storefront; seluruh CTA pembelian mengarah ke WhatsApp Concierge (`wa.me`). | Astro 7.2.4 (`^7.2.4`), Tailwind CSS 4.3.3, TypeScript |

---

## 2. Identitas Brand & Domain

Terverifikasi di `README.md`, `landingpage/src/layouts/Layout.astro`, `landingpage/src/styles/global.css`, dan `storefront/src/app/globals.css`:
- **Nama Brand:** Malega Apparel (`MALEGA APPAREL`)
- **Identitas Visual:** Navy gelap (`#0B132B`), Gold Accent (`#CBAC70`), Putih (`#FDFCFF`), Tipografi `Plus Jakarta Sans` (untuk Landingpage & Storefront) dan `Instrument Sans` (untuk Backoffice Vite build).
- **Domain Produksi yang Dikonfigurasi:**
  - Backoffice / API: `https://malega.my.id` / `https://api.malega.my.id` (`backoffice/config/cors.php`, `backoffice/.env.example`)
  - Storefront: `https://store.malega.my.id` (`backoffice/config/cors.php`, `backoffice/.env.example`)
  - Landingpage: `https://malega-apparel.com` (`landingpage/src/layouts/Layout.astro`, `canonicalURL`)

---

## 3. Fakta Penting vs Klaim Dokumentasi Lama

1. **Laravel Version & Database:** `README.md` root menyebut Laravel 13 + MySQL, sedangkan `backoffice/.agent/99-project/project-overview.md` menyebut Laravel 12.x + MySQL 8.0. Implementasi aktual di `backoffice/composer.json` adalah `laravel/framework: ^13.17`, dan `backoffice/.env.example` menggunakan `DB_CONNECTION=sqlite` secara default.
2. **Keterhubungan Landingpage:** `README.md` root mendeskripsikan workspace sebagai "3 project enterprise yang saling terintegrasi". Secara aktual di source code `landingpage/`, **belum ada** integrasi API maupun tautan ke `storefront/` atau `backoffice/`.
3. **Autentikasi Customer:** `backoffice/.agent/99-project/architecture.md` mendokumentasikan stateless Sanctum token, namun `CustomerAuthController` secara aktual menerbitkan token kustom berprefiks `mlg_cust_` yang disimpan di kolom `customers.remember_token` (selain juga mendukung session guard `customer` pada Google OAuth).

---

## 4. Navigasi Lanjutan

Lihat [CONTEXT_INDEX.md](./CONTEXT_INDEX.md) untuk daftar lengkap seluruh dokumen konteks, atau lanjutkan ke:
- [SYSTEM_ARCHITECTURE.md](./SYSTEM_ARCHITECTURE.md)
- [TECH_STACK.md](./TECH_STACK.md)
- [BUSINESS_FLOW.md](./BUSINESS_FLOW.md)
