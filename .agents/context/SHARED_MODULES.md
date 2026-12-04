# Shared Modules & Cross-System Contracts

> **Status Validitas:** Terverifikasi terhadap `backoffice/`, `landingpage/`, dan `storefront/` pada `2026-12-04`.

---

## 1. Apakah Ada Shared Code Package?

**Tidak ada.** Ketiga direktori (`backoffice/`, `landingpage/`, `storefront/`) adalah proyek terpisah tanpa workspace monorepo (`npm workspaces` / `pnpm` / shared TS package). Setiap proyek memiliki `package.json` dan `node_modules` sendiri.

---

## 2. Shared Design System (Duplikasi Terkelola)

Identitas visual diduplikasi di ketiga sistem:
- **Palet Utama:** Navy `#0B132B`, Gold `#CBAC70`, White `#FDFCFF`.
  - Didefinisikan di `landingpage/src/styles/global.css` (`@theme` + `:root`)
  - Didefinisikan di `storefront/src/app/globals.css` (`:root` + utility classes)
  - Digunakan pada template admin/tracking di `backoffice/resources/views/` (contoh: badge classes di `StockMovementType.php` memakai `#CBAC70`).
- **Aset Logo:** File `malega-brand.png` terdapat secara terpisah di:
  - `backoffice/public/brand/malega-brand.png`
  - `landingpage/public/img/malega-brand.png`
  - `storefront/public/img/malega-brand.png`

---

## 3. Shared Data Contracts (Implicit API Contract)

Kontrak data antara `backoffice` (PHP `App\Http\Resources\V1\*`) dan `storefront` (TypeScript `src/types/index.ts` & `src/lib/api.ts`) dijaga secara manual tanpa generator skema (seperti OpenAPI/TypeScript codegen):

| Domain | Producer (`backoffice/`) | Consumer (`storefront/`) | Catatan Sinkronisasi |
|---|---|---|---|
| Produk & Varian | `ProductListResource`, `ProductDetailResource`, `ProductVariantResource` | `src/types/index.ts` (`Product`, `ProductVariant`), `src/lib/api.ts` | `ProductVariantResource` tidak membungkus path gambar relatif dengan `asset()`, sementara `ProductIndex.php` kadang menambah prefix `storage/`. |
| Koleksi Lookbook | `CollectionResource` | `CatalogCollection`, `fetchCollectionsFromApi()` | Sama-sama memakai slug, season, palette, tags. |
| Checkout & Order | `StorefrontCheckoutRequest`, `OrderResource` | `useCheckoutSubmit.ts`, `OrderReceipt` | `CreateOrderAction` menerima `service_fee` dari klien (default `0`), sementara `CartContext` menghitung `serviceFee = 1000`. |
| Status Order | `OrderStatus`, `PaymentStatus`, `FulfillmentStatus` | `src/app/track/_lib/milestones.ts` | Dipecah menjadi 3 enum terpisah di Backoffice dan dipetakan ke 5 milestone UI di Storefront. |
| Static Fallback | `StorefrontCatalogSeeder.php` | `storefront/src/data/products.ts`, `katalog.ts` | Data produk awal serupa, namun jika katalog Backoffice berubah, fallback statis Storefront dan `CartDrawer` variant lookup (yang membaca `productsCatalog`) tidak otomatis ikut terbarui. |
