# Codebase Structure

> **Status Validitas:** Terverifikasi melalui pemindaian direktori rekursif pada `2026-12-04` (mengabaikan `node_modules`, `vendor`, `dist`, `.next`, `.astro`, `storage/framework`, `storage/logs`, `.git`).

---

## 1. Struktur Root (`c:\laragon\www\malega-apparel`)

```text
malega-apparel/
├── .agents/context/       # Dokumentasi konteks ekosistem (dibuat/diperbarui saat audit)
├── backoffice/            # Aplikasi Laravel 13 + Livewire 4 + REST API v1
├── landingpage/           # Aplikasi Astro 7 static editorial landing page
├── storefront/            # Aplikasi Next.js 16 e-commerce storefront (terintegrasi Backoffice)
├── storefront-v2/         # Kandidat alternatif storefront Next.js 16.4 (Wardrobe Rail UX, standalone mock API)
└── README.md              # Gambaran umum workspace & panduan menjalankan dev server
```

---

## 2. Struktur `backoffice/`

```text
backoffice/
├── .agent/                # Kumpulan pedoman & konteks internal AI agent (00-core s.d. 99-project)
├── app/
│   ├── Actions/           # Business actions per domain: Auth, Catalog, Customers, Inventory, Logistics, Marketing, Orders, Payment
│   ├── Console/Commands/  # SyncActiveShipmentsCommand (logistics:sync-active)
│   ├── Enums/             # FulfillmentStatus, OrderStatus, PaymentStatus, ProductStatus, StockMovementType, UserRole, VoucherType
│   ├── Http/
│   │   ├── Controllers/   # ShippingLabelController + Api/V1/* (10 controllers)
│   │   ├── Requests/      # FormRequest validasi API & checkout
│   │   └── Resources/V1/  # API JSON Resources (Category, Collection, Order, Product*, etc.)
│   ├── Livewire/          # 17 komponen Livewire + Forms/LoginForm.php
│   ├── Models/            # 18 Eloquent models
│   ├── Policies/          # UserPolicy
│   ├── Providers/         # AppServiceProvider
│   └── Services/          # Auth/GoogleIdentityVerifier, Barcode/Code128BarcodeGenerator, Logistics/BiteshipService, Payment/DuitkuService
├── bootstrap/             # app.php, providers.php
├── config/                # auth.php, biteship.php, cors.php, duitku.php, sanctum.php, services.php, dll.
├── database/
│   ├── factories/         # UserFactory
│   ├── migrations/        # 20+ file migrasi skema (2026_08_27 s.d. 2026_09_09)
│   └── seeders/           # DatabaseSeeder, StorefrontCatalogSeeder, CatalogSeeder, OrderSeeder, dll.
├── public/                # index.php, brand/malega-brand.png, build/ (aset Vite terkompilasi)
├── resources/views/       # Blade layouts, components, livewire/*, orders/shipping-label.blade.php
├── routes/                # web.php, api.php, console.php
├── scratch/               # simulate_payment.php (utilitas simulasi callback Duitku lokal)
└── tests/Feature/         # 17 suite feature test + Unit/ExampleTest.php
```

---

## 3. Struktur `landingpage/`

```text
landingpage/
├── public/                # favicon.ico, favicon.svg, img/malega-brand.png
├── src/
│   ├── components/
│   │   ├── home/          # 11 section komponen halaman utama (Hero, BrandStatement, FeaturedCollections, CategoryGrid, NewArrivals, EditorialCampaign, ModestCollection, BrandValues, BrandStory, SocialGallery, Newsletter)
│   │   ├── layout/        # Header.astro, MobileMenu.astro, Footer.astro
│   │   └── ui/            # ArrowLink.astro (unused), CollectionCard.astro, Marquee.astro, ProductCard.astro, SectionHeading.astro
│   ├── data/              # Static TS data: categories.ts, collections.ts, editorial.ts, navigation.ts, products.ts
│   ├── layouts/           # Layout.astro
│   ├── pages/             # index.astro (satu-satunya halaman)
│   └── styles/            # global.css (Tailwind v4 @theme)
├── AGENTS.md / CLAUDE.md  # Instruksi standar Astro dev
└── astro.config.mjs
```

---

## 4. Struktur `storefront/`

```text
storefront/
├── public/                # Aset statis & img/malega-brand.png
├── src/
│   ├── app/
│   │   ├── _components/   # FilterBar, FilterModal, StoreHomeClient
│   │   ├── _hooks/        # useProductFilter
│   │   ├── account/       # Halaman portal member + _components/ + _hooks/
│   │   ├── checkout/      # Halaman checkout + _components/ + _hooks/
│   │   ├── favorites/     # Halaman wishlist
│   │   ├── katalog/       # Halaman index & [slug] lookbook
│   │   ├── login/         # Wrapper render CustomerAccountPage
│   │   ├── order-confirmation/ # Halaman nota & konfirmasi + _components/ + _hooks/ + _constants/
│   │   ├── products/      # /products (redirect /) & /products/[id] + _components/ + _hooks/ + _constants/
│   │   ├── track/         # Halaman pelacakan resi publik + _components/ + _hooks/ + _constants/ + _lib/
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/        # Navbar, Footer, CartDrawer, SearchModal, WishlistModal, ProductCard, KatalogCard, PaymentLogo, FlyToCartAnimation, LuxuryToast, MobileBottomNav, BrandLogo
│   ├── context/           # AuthContext, CartContext, FlyToCartContext, WishlistContext
│   ├── data/              # Static fallback: products.ts, katalog.ts
│   ├── lib/               # api.ts, utils.ts
│   ├── providers/         # GoogleAuthProvider.tsx
│   └── types/             # index.ts
├── AGENTS.md / CLAUDE.md  # Catatan Next.js 16 agent rules
└── next.config.ts
```
