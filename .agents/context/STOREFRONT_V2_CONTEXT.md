# Storefront v2 Context (`storefront-v2/`)

> **Status Validitas:** Terverifikasi terhadap source code aktual di `storefront-v2/` pada `2026-12-04`.
> **Status Repositori:** Nested `.git` (sebelumnya `origin: https://github.com/WP2-AkmalSidik/store-front.git`) telah dihapus pada `2026-12-04` sehingga `storefront-v2/` menjadi direktori reguler di dalam repo `malega-apparel`.

---

## 1. Peran & Arsitektur Frontend

`storefront-v2/` (`package.json` name: `malega-store`) adalah **kandidat alternatif storefront** berbasis **Next.js 16.4.6 (App Router)**, **React 19.3.0**, **TanStack React Query (`^5.108.4`)**, **Zustand (`^5.1.0`)**, dan **Tailwind CSS 4.3.3** (`@tailwindcss/turbopack`).

Berbeda dengan `storefront/` yang terintegrasi ke `backoffice/`, `storefront-v2/` saat ini **100% self-contained (standalone)** menggunakan **Next.js Route Handlers lokal** (`/api/v1/*`) yang membaca data mock (`MOCK_CATALOG_DTOS`) dan menyimpan order sementara di `globalThis.__malegaOrders` (in-memory `Map`) serta `localStorage` (`zustand/persist`).

- **Desain Visual (`src/app/globals.css`, `src/app/layout.tsx`):** Tema terang editorial (`--wall: #ebe8e2`, `--ink: #161614`, `--gold: #d5b576`), tipografi `Instrument_Serif`, `Inter_Tight`, `IBM_Plex_Mono`.
- **Konfigurasi Next.js (`next.config.ts`):** Mengaktifkan `cacheComponents: true` dan `partialPrefetching: true`, dengan rule `@tailwindcss/turbopack` untuk `*.css`.

---

## 2. Peta Routes & API Lokal (`src/app/`)

### A. Halaman App Router
| Route | File Utama | Komponen & Fitur |
|---|---|---|
| `/` | `src/app/page.tsx` | `StorefrontShell` -> `StorefrontHeader`, `useCatalogQuery`, `useViewportMode` -> dynamic import (`ssr: false`) `DesktopRailStorefront` (wardrobe rail 1200x500 + physics + 3D Y-rotation + WAAPI take-down overlay) atau `MobileStorefront` (coverflow rail + `MobileProductSheet`). |
| `/bag` | `src/app/bag/page.tsx` | `BagPageView`: progress bar gratis ongkir (`$250`), kontrol kuantitas, kode promo `MALEGA10`, link ke `/checkout`. |
| `/checkout` | `src/app/checkout/page.tsx` | `CheckoutView`: form alamat Indonesia (12 provinsi), kurir (`JNE`, `SiCepat`, `J&T`, `Instant Sameday` khusus Jabodetabek), asuransi (`+$3`), gift box (`+$5`), channel pembayaran (VA/E-Wallet/Card/COD), submit ke `POST /api/v1/orders`. |
| `/orders` & `/orders/[orderNumber]` | `src/app/orders/page.tsx`, `[orderNumber]/page.tsx` | `OrderTrackingView`: pencarian `MLG-xxxxxx` / resi, daftar order dari `useOrderStore`, 7-stage visual stepper, timeline WIB, dan tombol simulasi `"Simulasi Tahap Berikutnya ->"` (`advanceOrderStage`). |
| `robots.ts` & `sitemap.ts` | `src/app/robots.ts`, `sitemap.ts` | SEO metadata (disallow `/api/`, `/checkout`). |

### B. Local Mock API Route Handlers (`src/app/api/v1/`)
| Method & Path | File | Perilaku Aktual |
|---|---|---|
| `GET /api/v1/products` | `src/app/api/v1/products/route.ts` | Filter `MOCK_CATALOG_DTOS` berdasarkan `category`, `q`, `page`, `pageSize` (1..50). |
| `GET /api/v1/products/[slug]` | `src/app/api/v1/products/[slug]/route.ts` | Lookup slug pada `MOCK_CATALOG_DTOS` (404 `PRODUCT_NOT_FOUND`). |
| `POST /api/v1/orders` | `src/app/api/v1/orders/route.ts` | Validasi alamat & telepon Indonesia (`isValidIndonesianPhone`), hitung order via `createValidatedOrder()`, simpan di `globalThis.__malegaOrders` (`Map` dengan seed `MLG-260801`). |
| `GET /api/v1/orders/[orderNumber]` | `src/app/api/v1/orders/[orderNumber]/route.ts` | Lookup order pada `getServerOrderStore()` (`404 ORDER_NOT_FOUND`). |

---

## 3. State Management, Services & Legacy

- **Zustand Stores (`src/stores/`):**
  - `cart-store.ts` (`useCartStore`): persist `items` ke `localStorage` (`"malega-store-cart"`).
  - `order-store.ts` (`useOrderStore`): persist `orders` ke `localStorage` (`"malega-store-orders"`), seed `SAMPLE_DEMO_ORDER` (`MLG-260801`), mendukung `advanceOrderStage`.
- **Services (`src/services/`):** `api-client.ts` (`apiFetch` dengan timeout 10s), `product-adapter.ts` (mapping DTO -> Domain `Product`), `product-service.ts`.
- **Data Statis (`src/data/`):** `mock-catalog.ts` (8 produk USD `$85`–`$360`, aset lokal `/images/{front,side,back}-*.webp`), `indonesia-shipping.ts` (12 provinsi, 6 opsi kurir, channel pembayaran, 7 stage tracking).
- **Folder `legacy/`:** Prototipe vanilla HTML/CSS/JS awal ("Wardrobe Rail") yang sudah di-porting ke Next.js/React dan diabaikan oleh ESLint (`eslint.config.mjs`).

---

## 4. Perbandingan dengan `storefront/` & Kesiapan Integrasi `backoffice/`

- **Keunggulan `storefront-v2/`:** UX Wardrobe Rail interaktif (desktop & mobile coverflow), arsitektur bersih dengan React Query + Zustand + DTO adapter (`product-adapter.ts`).
- **Fitur yang Belum Ada (vs `storefront/`):** Tidak ada autentikasi customer/Google OAuth, tidak ada integrasi Duitku/Biteship/Backoffice API, tidak ada ulasan produk, wishlist, voucher dinamis, membership tier, maupun halaman koleksi `/katalog`.
- **Ketidakcocokan Kontrak dengan `backoffice/`:** `storefront-v2` memakai endpoint `POST /api/v1/orders` (Backoffice: `POST /api/v1/orders/checkout`), mata uang `USD` (Backoffice: `IDR`), dan struktur DTO yang berbeda. Untuk menggantikan `storefront/`, perlu penyesuaian adapter & integrasi endpoint Backoffice.
