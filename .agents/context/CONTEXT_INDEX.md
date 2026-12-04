# Context Index — Malega Apparel Ecosystem

> **Pusat Navigasi Dokumentasi Konteks** (`c:\laragon\www\malega-apparel\.agents\context\`)
> **Terakhir Diaudit & Diverifikasi:** `2026-12-04`

Dokumentasi di direktori ini disusun berdasarkan **Evidence-Based Analysis** terhadap source code aktual di `backoffice/`, `landingpage/`, dan `storefront/`.

---

## Peta Dokumen

| Dokumen | Fokus & Cakupan |
|---|---|
| [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) | Ringkasan ekosistem, peran aktual 3 sistem, identitas brand, dan perbedaan klaim README vs implementasi. |
| [SYSTEM_ARCHITECTURE.md](./SYSTEM_ARCHITECTURE.md) | Arsitektur keseluruhan (diagram Mermaid), batas tanggung jawab, data ownership, dan konfigurasi proxy/CORS. |
| [TECH_STACK.md](./TECH_STACK.md) | Versi bahasa, framework, library, dan tooling aktual di `backoffice/`, `storefront/`, dan `landingpage/`. |
| [CODEBASE_STRUCTURE.md](./CODEBASE_STRUCTURE.md) | Peta direktori dan lokasi modul penting di seluruh workspace. |
| [BACKOFFICE_CONTEXT.md](./BACKOFFICE_CONTEXT.md) | Audit mendalam `backoffice/` (Laravel 13 + Livewire 4): rute web, actions, services, scheduler, dan perbandingan `.agent/`. |
| [LANDINGPAGE_CONTEXT.md](./LANDINGPAGE_CONTEXT.md) | Audit mendalam `landingpage/` (Astro 7): komponen, data statis, design tokens, dan isolasi dari sistem lain. |
| [STOREFRONT_CONTEXT.md](./STOREFRONT_CONTEXT.md) | Audit mendalam `storefront/` (Next.js 16): rute App Router, Context state, hooks, dan perilaku fallback. |
| [STOREFRONT_V2_CONTEXT.md](./STOREFRONT_V2_CONTEXT.md) | Audit mendalam `storefront-v2/` (Next.js 16.4 + React Query + Zustand): Wardrobe Rail UX, local mock API, dan perbandingan dengan `storefront/`. |
| [DATABASE_CONTEXT.md](./DATABASE_CONTEXT.md) | Skema database aktual, ERD Mermaid, seluruh tabel/enum, serta catatan seeder. |
| [API_AND_INTEGRATION.md](./API_AND_INTEGRATION.md) | Daftar lengkap endpoint `/api/v1/*`, konsumen di Storefront, Duitku, Biteship, Google OAuth, dan isu `API_BASE`. |
| [BUSINESS_FLOW.md](./BUSINESS_FLOW.md) | Alur end-to-end: Checkout + Duitku + Stok, Fulfillment + Biteship + Cron, Review, dan alur WhatsApp Landingpage. |
| [AUTHENTICATION_AND_AUTHORIZATION.md](./AUTHENTICATION_AND_AUTHORIZATION.md) | Dual-guard (`web` & `customer`), Staff RBAC (`UserPolicy`), Customer token (`remember_token`), dan gap keamanan. |
| [SHARED_MODULES.md](./SHARED_MODULES.md) | Analisis duplikasi desain, aset, kontrak API implisit, dan ketiadaan shared code package. |
| [DEVELOPMENT_GUIDELINES.md](./DEVELOPMENT_GUIDELINES.md) | Panduan menjalankan dev server, testing, linting, env vars, dan aturan modifikasi kode. |
| [KNOWN_ISSUES_AND_TECHNICAL_DEBT.md](./KNOWN_ISSUES_AND_TECHNICAL_DEBT.md) | Daftar bug terverifikasi, risiko keamanan, technical debt, inkonsistensi, serta gap analisis. |

---

## Panduan Pemeliharaan Konteks

- Setiap kali terjadi perubahan pada **rute API**, **skema migrasi**, **kontrak resource**, atau **alur checkout/auth**, perbarui dokumen terkait dan catat tanggal verifikasi terbaru.
- Jangan menuliskan asumsi; setiap temuan baru harus merujuk pada path file dan simbol kode aktual.
