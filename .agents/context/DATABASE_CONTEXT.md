# Database Context

> **Status Validitas:** Terverifikasi terhadap seluruh file di `backoffice/database/migrations/`, `backoffice/app/Models/`, dan `backoffice/app/Enums/` pada `2026-12-04`.

---

## 1. Engine & Konfigurasi

- **Default Development (`.env.example`):** `DB_CONNECTION=sqlite`.
- **Testing (`phpunit.xml`):** `sqlite` `:memory:`.
- **Produksi yang Didukung:** MySQL 8.x / SQLite (skema menggunakan migrasi standar Laravel dengan foreign key constraints & JSON columns).

---

## 2. Entity-Relationship Diagram (Core Domain)

```mermaid
erDiagram
    users ||--o{ stock_movements : "records"
    users ||--o{ order_status_histories : "logs"
    categories ||--o{ products : "categorizes"
    fabric_specifications ||--o{ products : "specifies"
    collections }o--o{ products : "collection_product"
    products ||--o{ product_variants : "has"
    products ||--o{ product_images : "has"
    products ||--o{ product_reviews : "receives"
    product_variants ||--|| inventory_items : "tracks"
    inventory_items ||--o{ stock_movements : "ledger"

    membership_tiers ||--o{ customers : "assigns"
    vouchers ||--o{ membership_tiers : "exclusive_voucher"
    customers ||--o{ orders : "places"
    customers ||--o{ product_reviews : "writes"
    customers ||--o{ voucher_usages : "uses"

    orders ||--o{ order_items : "contains"
    orders ||--|| order_addresses : "ships_to"
    orders ||--o{ shipments : "fulfilled_by"
    orders ||--o{ payments : "paid_via"
    orders ||--o{ order_status_histories : "tracks"
    orders ||--o{ voucher_usages : "applies"
    vouchers ||--o{ voucher_usages : "logged_in"
```

---

## 3. Daftar Tabel & Skema Aktual

### A. System & Auth Tables
- **`users`**: `id`, `name`, `email` (unique), `email_verified_at`, `password`, `role` (`UserRole`: `admin`, `manager`, `warehouse_staff`, `customer_service`), `is_active`, `last_login_at`, `remember_token`, timestamps.
- **`personal_access_tokens`**, **`sessions`**, **`password_reset_tokens`**, **`cache`**, **`cache_locks`**, **`jobs`**, **`job_batches`**, **`failed_jobs`**.

### B. Catalog & Inventory Tables
- **`categories`**: `id`, `name`, `slug` (unique), `description`, `sort_order`, `is_active`, timestamps.
- **`collections`**: `id`, `name`, `subtitle`, `slug` (unique), `season`, `release_year`, `badge`, `description`, `banner_path`, `cover_image`, `banner_image`, `featured_material`, `gsm_weight`, `storytelling`, `palette` (json), `tags` (json), `is_active`, timestamps.
- **`fabric_specifications`**: `id`, `name`, `brand`, `gramasi`, `material`, `fit_cutting`, `collar_hood`, `care_instructions`, `extra_specs` (json), `is_active`, timestamps.
- **`products`**: `id`, `category_id` (FK restrictOnDelete), `fabric_spec_id` (FK nullOnDelete), `name`, `subtitle`, `badge`, `rating` (decimal 3,2), `review_count`, `sold_count`, `slug` (unique), `description`, `material`, `gsm`, `fit`, `origin`, `features` (json), `specifications` (json), `status` (`ProductStatus`: `draft`, `active`, `inactive`, `archived`), `featured_image`, timestamps.
- **`collection_product`**: pivot `collection_id` + `product_id` (composite PK, cascade).
- **`product_variants`**: `id`, `product_id` (FK cascade), `sku` (unique, 64), `title`, `color_name`, `color_hex`, `size`, `image_url`, `price`, `compare_at_price`, `cost_price`, `weight_grams` (default 250), `is_active`, timestamps.
- **`product_images`**: `id`, `product_id` (FK cascade), `image_path`, `sort_order`, `is_primary`, timestamps.
- **`inventory_items`**: `id`, `variant_id` (unique FK cascade), `on_hand`, `reserved`, `low_stock_threshold` (default 5), timestamps. Virtual available stock: `max(0, on_hand - reserved)`.
- **`stock_movements`**: `id`, `inventory_item_id` (FK cascade), `user_id` (FK nullOnDelete), `order_id`, `type` (`StockMovementType`: `inbound`, `adjustment`, `reserved`, `released`, `fulfilled`, `returned`), `quantity_change`, `on_hand_before`, `on_hand_after`, `reserved_before`, `reserved_after`, `reference_note`, `created_at` (`$timestamps = false`).

### C. Customer, Loyalty & Review Tables
- **`membership_tiers`**: `id`, `name` (unique), `slug` (unique), `min_spend`, `voucher_id` (FK nullOnDelete), `badge_text`, `badge_color`, `discount_label`, `description`, `perks` (json), `order`, `is_active`, timestamps.
- **`customers`**: `id`, `name`, `email` (**indexed, NOT unique**), `google_id` (nullable unique), `phone` (nullable indexed), `password` (nullable), `email_verified_at`, `avatar`, `is_active`, `marketing_opt_in`, `membership_tier` (string default `'Silver'`), `membership_tier_id` (FK nullOnDelete), `total_orders_count`, `total_spend_amount`, `saved_addresses` (json), `wishlist` (json), `last_login_at`, `remember_token` (menyimpan bearer token API customer), timestamps.
- **`product_reviews`**: `id`, `product_id` (FK cascade), `customer_id` (FK cascade), `order_id` (FK nullOnDelete), `order_item_id` (FK nullOnDelete), `rating` (tinyint), `headline`, `review`, `fit_rating`, `is_verified_purchase`, `status` (default `'approved'`), `admin_reply`, `admin_replied_at`, timestamps.

### D. Orders, Payments, Logistics & Marketing Tables
- **`orders`**: `id`, `order_number` (unique, 32), `customer_id` (FK nullOnDelete), `source` (default `'web'`), `order_status` (`OrderStatus`: `pending`, `processing`, `completed`, `cancelled`), `payment_status` (`PaymentStatus`: `unpaid`, `paid`, `refunded`, `failed`), `fulfillment_status` (`FulfillmentStatus`: `unfulfilled`, `partial`, `fulfilled`, `delivered`, `returned`), `subtotal`, `discount_total`, `shipping_total`, `service_fee`, `tax_total`, `grand_total`, `notes`, timestamps.
- **`order_items`**: `id`, `order_id` (FK cascade), `product_id`, `variant_id`, `product_name`, `variant_title`, `sku`, `unit_price`, `quantity`, `subtotal`, timestamps.
- **`order_addresses`**: `id`, `order_id` (FK cascade), `recipient_name`, `phone`, `address_line1`, `address_line2`, `city`, `province`, `postal_code`, `courier_name`, `tracking_number`, timestamps.
- **`shipments`**: `id`, `order_id` (FK cascade), `biteship_order_id`, `biteship_tracking_id`, `courier_company`, `courier_service_name`, `waybill_id`, `tracking_url`, `shipment_fee`, `status`, `shipper_snapshot` (json), `destination_snapshot` (json), `tracking_history` (json), `shipped_at`, `delivered_at`, `notes`, timestamps.
- **`payments`**: `id`, `order_id` (FK cascade), `payment_gateway` (default `'duitku'`), `merchant_order_id` (unique), `reference`, `payment_method`, `payment_method_name`, `amount`, `admin_fee`, `net_amount`, `status`, `payment_url`, `va_number`, `qr_string`, `payload` (json), `callback_payload` (json), `paid_at`, `expires_at`, timestamps.
- **`order_status_histories`**: `id`, `order_id` (FK cascade), `user_id`, `from_status`, `to_status`, `notes`, `created_at` (`$timestamps = false`).
- **`vouchers`**: `id`, `code` (unique, 50), `name`, `description`, `type` (`VoucherType`: `percentage`, `fixed_amount`, `free_shipping`), `amount`, `max_discount_amount`, `min_order_amount`, `usage_limit_total`, `used_count`, `usage_limit_per_user`, `valid_from`, `valid_until`, `is_active`, `is_public`, `allow_guest`, timestamps, `softDeletes`.
- **`voucher_usages`**: `id`, `voucher_id` (FK cascade), `order_id` (FK nullOnDelete), `customer_id` (FK nullOnDelete), `customer_email`, `customer_phone`, `discount_amount`, timestamps.

---

## 4. Catatan Seeders (`database/seeders/`)

`DatabaseSeeder` memanggil seeding 4 staff users (`admin@malega.id`, `manager@malega.id`, `warehouse@malega.id`, `cs@malega.id`), lalu `StorefrontCatalogSeeder` (4 kategori, 5 koleksi, 8 produk + stok), dan `OrderSeeder`. Namun `OrderSeeder` mencari SKU dari `CatalogSeeder` (bukan `StorefrontCatalogSeeder`), sehingga return early bila `CatalogSeeder` belum dijalankan. `FabricSpecificationSeeder`, `VoucherSeeder`, dan `MembershipTierSeeder` tersedia sebagai seeder terpisah.
