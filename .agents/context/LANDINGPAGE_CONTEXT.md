# Landingpage Context (`landingpage/`)

> **Status Validitas:** Terverifikasi terhadap seluruh file di `landingpage/src/` pada `2026-12-04`.

---

## 1. Peran & Arsitektur

`landingpage/` adalah situs **editorial & brand storytelling statis** berbasis **Astro 7.2.4** dan **Tailwind CSS v4.3.3**. Situs ini hanya memiliki **satu halaman** (`src/pages/index.astro`) dan **tidak memiliki** endpoint API, SSR adapter, maupun koneksi ke `backoffice/` atau `storefront/`.

- **Konfigurasi (`astro.config.mjs`):** `defineConfig({ vite: { plugins: [tailwindcss()] } })`. Output default `static` tanpa `site` atau `adapter`.
- **Layout (`src/layouts/Layout.astro`):** `<html lang="id">`, memuat Google Fonts `Plus Jakarta Sans` (`400;500;600;700`), Open Graph (`og_locale: id_ID`), Twitter Card, dan JSON-LD `Organization` + `Brand` (`https://malega-apparel.com`).
- **Design Tokens (`src/styles/global.css`):** Mendefinisikan `@theme` warna `--color-malega-navy: #0B132B`, `--color-malega-gold: #CBAC70`, `--color-malega-white: #FDFCFF`, serta class `.glass-header`, `.gold-gradient-text`, `.editorial-card`, `.animate-marquee`.

---

## 2. Struktur Halaman & Komponen (`src/pages/index.astro`)

`index.astro` merender `Header`, 12 section di `<main>`, dan `Footer`:

| Urutan | Komponen | File Path | Sumber Data & Interaksi |
|---|---|---|---|
| Header | `Header` + `MobileMenu` | `src/components/layout/Header.astro`, `MobileMenu.astro` | `MAIN_NAV` (anchor `#collections`..`#about`), link WhatsApp Concierge (`wa.me/6281234567890`), toggle scroll class & mobile drawer via inline `<script>`. |
| 1 | `Hero` | `src/components/home/Hero.astro` | Statis; CTA ke `#collections` dan `#statement`. |
| 2 | `Marquee` | `src/components/ui/Marquee.astro` | Teks berjalan statis (`prefers-reduced-motion` supported). |
| 3 | `BrandStatement` | `src/components/home/BrandStatement.astro` | Copy filosofi brand statis (`#statement`). |
| 4 | `FeaturedCollections` | `src/components/home/FeaturedCollections.astro` | `FEATURED_COLLECTIONS` (`src/data/collections.ts`) via `CollectionCard.astro`. |
| 5 | `CategoryGrid` | `src/components/home/CategoryGrid.astro` | `CATEGORIES` (`src/data/categories.ts`), link ke `#new-arrivals` / `#modest`. |
| 6 | `NewArrivals` | `src/components/home/NewArrivals.astro` | `NEW_ARRIVALS` (`src/data/products.ts`) via `ProductCard.astro` + CTA WhatsApp. |
| 7 | `EditorialCampaign` | `src/components/home/EditorialCampaign.astro` | Lookbook `SS26` statis + 3 statistik kain (`#editorial`). |
| 8 | `ModestCollection` | `src/components/home/ModestCollection.astro` | Lineup modest/koko (`#modest`) + CTA WhatsApp. |
| 9 | `BrandValues` | `src/components/home/BrandValues.astro` | `BRAND_VALUES` (`src/data/editorial.ts`). |
| 10 | `BrandStory` | `src/components/home/BrandStory.astro` | Narasi atelier (`#about`). |
| 11 | `SocialGallery` | `src/components/home/SocialGallery.astro` | `SOCIAL_GALLERY` (`src/data/editorial.ts`), semua kartu mengarah ke Instagram. |
| 12 | `Newsletter` | `src/components/home/Newsletter.astro` | Form `#newsletter-form` dengan `onsubmit` client-side only (tampilkan `#newsletter-success` & reset form; **tanpa backend**). |
| Footer | `Footer` | `src/components/layout/Footer.astro` | `FOOTER_DIRECTORY`, `SOCIAL_LINKS`, SVG wordmark `MALEGA APPAREL`, 3 link `#`. |

---

## 3. Data Layer & Ketergantungan Eksternal

Seluruh file di `src/data/` (`categories.ts`, `collections.ts`, `editorial.ts`, `navigation.ts`, `products.ts`) berisi array TypeScript statis dengan gambar dari `https://images.unsplash.com/...`.

- **Komponen Tidak Terpakai:** `src/components/ui/ArrowLink.astro` tidak diimpor di mana pun.
- **Placeholder Aktif:**
  - 6 dari 8 produk di `NEW_ARRIVALS` memiliki `href: "#"`.
  - Link `Shipping & Delivery`, `Return Policy`, `Privacy Policy`, `Terms of Service`, dan `Accessibility` menggunakan `href="#"`.
  - Nomor WhatsApp menggunakan placeholder `6281234567890`.
