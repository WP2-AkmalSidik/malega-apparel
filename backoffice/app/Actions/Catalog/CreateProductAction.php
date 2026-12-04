<?php

namespace App\Actions\Catalog;

use App\Enums\ProductStatus;
use App\Models\InventoryItem;
use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CreateProductAction
{
    /**
     * Create a product with its variants and initialize inventory records in an atomic transaction.
     *
     * @param array{
     *     category_id: int,
     *     name: string,
     *     slug?: string|null,
     *     description?: string|null,
     *     status?: ProductStatus|string,
     *     featured_image?: string|null,
     *     collection_ids?: array<int>,
     *     variants: array<int, array{
     *         sku: string,
     *         title: string,
     *         price: int,
     *         compare_at_price?: int|null,
     *         cost_price?: int|null,
     *         weight_grams?: int,
     *         is_active?: bool
     *     }>
     * } $data
     *
     * @throws ValidationException
     */
    public function execute(array $data): Product
    {
        if (empty($data['variants'])) {
            throw ValidationException::withMessages([
                'variants' => 'Produk wajib memiliki minimal satu varian (SKU).',
            ]);
        }

        // Validate SKU uniqueness within the incoming payload
        $skus = array_column($data['variants'], 'sku');
        if (count($skus) !== count(array_unique($skus))) {
            throw ValidationException::withMessages([
                'variants' => 'Terdapat duplikasi kode SKU pada varian yang dimasukkan.',
            ]);
        }

        // Check SKU uniqueness in the database
        $existing = ProductVariant::whereIn('sku', $skus)->pluck('sku')->first();
        if ($existing) {
            throw ValidationException::withMessages([
                'variants' => "Kode SKU '{$existing}' sudah terdaftar di sistem. Gunakan SKU lain.",
            ]);
        }

        return DB::transaction(function () use ($data) {
            $slug = ! empty($data['slug']) ? Str::slug($data['slug']) : Str::slug($data['name']);

            $originalSlug = $slug;
            $count = 1;
            while (Product::where('slug', $slug)->exists()) {
                $slug = "{$originalSlug}-{$count}";
                $count++;
            }

            $fabricSpec = ! empty($data['fabric_spec_id']) ? \App\Models\FabricSpecification::find($data['fabric_spec_id']) : null;
            $baseSpecs = is_array($data['specifications'] ?? null) ? $data['specifications'] : [];
            $specifications = $fabricSpec
                ? array_merge($baseSpecs, $fabricSpec->toProductSpecifications())
                : ($baseSpecs ?: null);

            $normalizePath = static function (?string $path): ?string {
                if (! $path) {
                    return null;
                }
                $trimmed = trim($path);
                if ($trimmed === '') {
                    return null;
                }
                if (str_starts_with($trimmed, 'http://') || str_starts_with($trimmed, 'https://')) {
                    return $trimmed;
                }

                return preg_replace('#^/?storage/#', '', ltrim($trimmed, '/'));
            };

            $material = ! empty($data['material']) ? trim((string) $data['material']) : ($fabricSpec?->material ?? null);
            $gsm = ! empty($data['gsm']) ? (int) $data['gsm'] : ($fabricSpec?->gramasi ? (int) filter_var($fabricSpec->gramasi, FILTER_SANITIZE_NUMBER_INT) : null);
            $fit = ! empty($data['fit']) ? trim((string) $data['fit']) : ($fabricSpec?->fit_cutting ?? null);
            $care = ! empty($data['care_instructions']) ? trim((string) $data['care_instructions']) : ($fabricSpec?->care_instructions ?? null);

            $product = Product::create([
                'category_id' => $data['category_id'],
                'fabric_spec_id' => $data['fabric_spec_id'] ?? null,
                'name' => $data['name'],
                'slug' => $slug,
                'description' => $data['description'] ?? null,
                'material' => $material,
                'gsm' => $gsm ?: null,
                'fit' => $fit,
                'care_instructions' => $care,
                'specifications' => $specifications,
                'status' => $data['status'] ?? ProductStatus::Active,
                'sort_order' => (int) ($data['sort_order'] ?? 0),
                'featured_image' => $normalizePath($data['featured_image'] ?? null),
                'back_image' => $normalizePath($data['back_image'] ?? null),
                'side_image' => $normalizePath($data['side_image'] ?? null),
            ]);

            if (! empty($data['collection_ids'])) {
                $product->collections()->sync($data['collection_ids']);
            }

            foreach ($data['variants'] as $variantData) {
                $variant = $product->variants()->create([
                    'sku' => strtoupper(trim($variantData['sku'])),
                    'title' => $variantData['title'] ?? 'Standard Variant',
                    'color_name' => ! empty($variantData['color_name']) ? trim($variantData['color_name']) : null,
                    'color_hex' => ! empty($variantData['color_hex']) ? trim($variantData['color_hex']) : null,
                    'size' => ! empty($variantData['size']) ? trim($variantData['size']) : null,
                    'image_url' => $normalizePath($variantData['image_url'] ?? null),
                    'back_image_url' => $normalizePath($variantData['back_image_url'] ?? null),
                    'side_image_url' => $normalizePath($variantData['side_image_url'] ?? null),
                    'price' => (int) $variantData['price'],
                    'compare_at_price' => ! empty($variantData['compare_at_price']) ? (int) $variantData['compare_at_price'] : null,
                    'cost_price' => ! empty($variantData['cost_price']) ? (int) $variantData['cost_price'] : null,
                    'weight_grams' => ! empty($variantData['weight_grams']) ? (int) $variantData['weight_grams'] : 250,
                    'is_active' => $variantData['is_active'] ?? true,
                ]);

                // Initialize inventory item record (ADR-001)
                InventoryItem::firstOrCreate(
                    ['variant_id' => $variant->id],
                    ['on_hand' => 0, 'reserved' => 0, 'low_stock_threshold' => 5]
                );
            }

            return $product->load(['category', 'collections', 'variants.inventoryItem', 'images']);
        });
    }
}
