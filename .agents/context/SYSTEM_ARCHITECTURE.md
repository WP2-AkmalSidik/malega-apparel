# System Architecture

> **Status Validitas:** Terverifikasi terhadap source code aktual pada `2026-12-04`.

---

## 1. Gambaran Arsitektur Ekosistem

Ekosistem `malega-apparel` menggunakan arsitektur **Decoupled Monolith-Backend + Headless Storefront + Standalone Static Landing Page**:

- **Backoffice (`backoffice/`)** bertindak sebagai **Single Source of Truth** untuk data katalog, inventaris (stok & reservasi), pelanggan, loyalty tier, voucher, pesanan, pembayaran, dan pengiriman. Ia menyajikan:
  1. **Admin UI** berbasis Laravel Livewire v4 (`routes/web.php`).
  2. **Public Order Tracking UI** (`/track/{order_number?}` di `routes/web.php`).
  3. **REST API v1** (`/api/v1/*` di `routes/api.php`) untuk dikonsumsi oleh `storefront/`.
  4. **Webhook Endpoints** (`/api/v1/webhooks/duitku` dan `/api/v1/webhooks/biteship`).
- **Storefront (`storefront/`)** bertindak sebagai **Headless E-Commerce Frontend** (Next.js App Router). Halaman katalog/produk melakukan SSR fetch ke Backoffice API (`cache: 'no-store'`) dan memiliki **static fallback** (`src/data/products.ts`, `src/data/katalog.ts`) bila API gagal diakses.
- **Storefront v2 (`storefront-v2/`)** adalah **kandidat alternatif storefront** (Next.js 16.4 + React Query + Zustand) yang saat ini **100% standalone** dengan Next.js Route Handlers lokal (`/api/v1/products`, `/api/v1/orders`), data mock USD, dan store in-memory/`localStorage` (belum terhubung ke `backoffice/`).
- **Landingpage (`landingpage/`)** berdiri sendiri sebagai **Static Editorial Site** (Astro) tanpa komunikasi jaringan ke Backoffice maupun Storefront.

```mermaid
flowchart LR
    Customer((Pelanggan))
    Admin((Staff / Admin))

    subgraph LP["landingpage/ (Astro 7 Static)"]
        LP_Page["index.astro + Static Data"]
    end

    subgraph SF["storefront/ (Next.js 16 App Router)"]
        SF_SSR["SSR Pages (/, /products/[id], /katalog)"]
        SF_Client["Client Flows (/checkout, /account, /track)"]
        SF_Fallback["Static Fallback (src/data/*)"]
    end

    subgraph BO["backoffice/ (Laravel 13 + Livewire 4)"]
        BO_Web["Livewire Admin UI (routes/web.php)"]
        BO_API["REST API v1 (/api/v1/*)"]
        BO_Actions["Domain Actions & Services"]
        BO_DB[(SQLite / MySQL)]
        BO_Sched["Scheduler: logistics:sync-active (30m)"]
    end

    subgraph EXT["External Services"]
        Duitku["Duitku Payment Gateway v2"]
        Biteship["Biteship Logistics API"]
        Google["Google OAuth / Identity"]
        WhatsApp["WhatsApp Concierge (wa.me)"]
    end

    Customer --> LP_Page
    LP_Page -->|CTA Links| WhatsApp
    Customer --> SF_SSR
    Customer --> SF_Client
    Admin --> BO_Web

    SF_SSR -->|HTTP GET| BO_API
    SF_SSR -.->|Error Fallback| SF_Fallback
    SF_Client -->|HTTP + Bearer / Cookie| BO_API
    SF_Client -->|OAuth Popup| Google

    BO_Web --> BO_Actions
    BO_API --> BO_Actions
    BO_Sched --> BO_Actions
    BO_Actions --> BO_DB

    BO_Actions -->|Create Invoice / Check Status| Duitku
    Duitku -->|Callback Webhook| BO_API
    BO_Actions -->|Rates / Create Order / Track| Biteship
    Biteship -->|Tracking Webhook| BO_API
    BO_Actions -->|Verify ID Token| Google
```

---

## 2. Batas Tanggung Jawab & Data Ownership

| Domain Data | Pemilik Utama (Source of Truth) | Konsumen / Replika |
|---|---|---|
| Produk, Varian, Kategori, Koleksi, Fabric Spec | `backoffice/` (`products`, `product_variants`, `categories`, `collections`, `fabric_specifications`) | `storefront/` via `GET /api/v1/*` (memiliki fallback statis di `src/data/*`) |
| Stok (`on_hand`, `reserved`, `StockMovement`) | `backoffice/` (`inventory_items`, `stock_movements`) | Diekspos sebagai `stock` / `available_stock` pada API produk |
| Pelanggan, Alamat Tersimpan, Wishlist, Tier | `backoffice/` (`customers`, `membership_tiers`) | `storefront/` menyimpan cache sesi/token di `localStorage` & cart di `localStorage` |
| Order, Item, Pembayaran, Pengiriman | `backoffice/` (`orders`, `order_items`, `payments`, `shipments`) | `storefront/` menerima `OrderReceipt` / tracking via API (ada fallback mock lokal jika gagal/offline) |
| Voucher & Penggunaan Voucher | `backoffice/` (`vouchers`, `voucher_usages`) | `storefront/` memvalidasi via `POST /api/v1/vouchers/validate` |
| Konten Editorial Landing Page | `landingpage/src/data/*.ts` | Tidak dibagikan ke sistem lain |

---

## 3. Pola Infrastruktur & Proxy

Terverifikasi di `backoffice/bootstrap/app.php` dan `backoffice/app/Providers/AppServiceProvider.php`:
- Backoffice mengaktifkan `$middleware->trustProxies(at: '*')` untuk mendukung reverse proxy (seperti Cloudflare Tunnel).
- `AppServiceProvider::boot()` memaksa `URL::forceScheme('https')` saat mendeteksi header `X-Forwarded-Proto: https` atau `APP_URL` produksi berbasis `https://`.
- `storefront/next.config.ts` mengatur header global `Cross-Origin-Opener-Policy: same-origin-allow-popups` untuk kompatibilitas popup `@react-oauth/google`.
- `backoffice/config/cors.php` mengizinkan `supports_credentials: true` untuk `api/*` dan `sanctum/csrf-cookie` dari origin lokal (`localhost:3000/3100`, `127.0.0.1:3000/3100`) serta domain `malega.my.id`.
