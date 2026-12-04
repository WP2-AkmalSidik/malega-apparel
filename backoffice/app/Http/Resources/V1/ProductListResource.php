<?php

namespace App\Http\Resources\V1;

use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Product
 */
class ProductListResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $minPrice = $this->variants->min('price') ?? 0;
        $maxPrice = $this->variants->max('price') ?? 0;
        $minVariant = $this->variants->sortBy('price')->first();
        $compareAt = $minVariant?->compare_at_price;
        $discountPct = ($compareAt && $compareAt > $minPrice) ? (int) round((($compareAt - $minPrice) / $compareAt) * 100) : 0;

        $featured = $this->featured_image_url
            ?: (Product::resolveStorageUrl($this->variants->first(fn ($v) => ! empty($v->image_url))?->image_url)
            ?? 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=900&auto=format&fit=crop&q=80');

        $care = $this->care_instructions
            ?: $this->fabricSpecification?->care_instructions
            ?: ($this->specifications['Care'] ?? $this->specifications['Perawatan'] ?? null);

        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'subtitle' => $this->subtitle ?: ($this->fabricSpecification ? "{$this->fabricSpecification->material} • {$this->fabricSpecification->gramasi}" : ''),
            'badge' => $this->badge,
            'description' => $this->description,
            'rating' => (float) ($this->rating ?? 0.0),
            'review_count' => (int) ($this->review_count ?? 0),
            'sold_count' => (int) ($this->sold_count ?: 0),
            'material' => $this->material ?: $this->fabricSpecification?->material ?: 'Premium Cotton',
            'gsm' => $this->gsm ?: ($this->fabricSpecification?->gramasi ? (int) filter_var($this->fabricSpecification->gramasi, FILTER_SANITIZE_NUMBER_INT) : 300),
            'fit' => $this->fit ?: $this->fabricSpecification?->fit_cutting ?: 'Modern Fit',
            'care_instructions' => $care,
            'specifications' => $this->fabricSpecification ? $this->fabricSpecification->toProductSpecifications() : ($this->specifications ?: []),
            'category' => [
                'id' => $this->category?->id,
                'name' => $this->category?->name ?? 'Streetwear',
                'slug' => $this->category?->slug ?? 'streetwear',
            ],
            'featured_image_url' => $featured,
            'price' => [
                'min' => (int) $minPrice,
                'max' => (int) $maxPrice,
                'compare_at' => $compareAt ? (int) $compareAt : null,
                'discount_percentage' => $discountPct,
                'formatted' => $this->formatted_price_range,
            ],
            'colors' => $this->colors,
            'sizes' => $this->sizes,
            'variants_count' => $this->variants->count(),
            'is_in_stock' => $this->variants->isEmpty() || $this->variants->some(fn ($v) => ($v->inventoryItem?->available ?? 0) > 0),
            'variants' => ProductVariantResource::collection($this->whenLoaded('variants')),
            'wardrobe_meta' => $this->resolveWardrobeMeta(),
        ];
    }

    /**
     * Public wrapper for ProductDetailResource reuse.
     *
     * @return array<string, mixed>|null
     */
    public function resolveWardrobeMetaPublic(): ?array
    {
        return $this->resolveWardrobeMeta();
    }

    /**
     * Resolve wardrobe rail media URLs if present in product specifications.
     *
     * @return array<string, mixed>|null
     */
    protected function resolveWardrobeMeta(): ?array
    {
        $specs = is_array($this->specifications) ? $this->specifications : [];
        $specMedia = is_array($specs['wardrobe_media'] ?? null) ? $specs['wardrobe_media'] : [];
        $specColorMedia = is_array($specs['wardrobe_color_media'] ?? null) ? $specs['wardrobe_color_media'] : [];

        $buildAngle = static function (?string $dbUrl, array $fallbackMeta, ?string $defaultUrl): array {
            $url = $dbUrl ?: Product::resolveStorageUrl($fallbackMeta['url'] ?? null) ?: $defaultUrl ?: '';
            return [
                'url' => $url,
                'width' => (int) ($fallbackMeta['width'] ?? 420),
                'height' => (int) ($fallbackMeta['height'] ?? 535),
                'body_width' => (int) ($fallbackMeta['body_width'] ?? 380),
            ];
        };

        $frontDefault = $this->featured_image_url;
        $backDefault = $this->back_image_url ?: $frontDefault;
        $sideDefault = $this->side_image_url ?: $frontDefault;

        $media = [
            'front' => $buildAngle($frontDefault, $specMedia['front'] ?? [], $frontDefault),
            'back' => $buildAngle($backDefault, $specMedia['back'] ?? [], $frontDefault),
            'side' => [
                'url' => $sideDefault ?: Product::resolveStorageUrl($specMedia['side']['url'] ?? null) ?: $frontDefault ?: '',
                'width' => (int) ($specMedia['side']['width'] ?? 138),
                'height' => (int) ($specMedia['side']['height'] ?? 542),
                'body_width' => (int) ($specMedia['side']['body_width'] ?? 98),
            ],
        ];

        $colorMedia = [];
        foreach ($this->variants as $variant) {
            $cName = trim((string) ($variant->color_name ?: $this->subtitle ?: 'Default'));
            $cKey = strtolower(str_replace(' ', '-', $cName));
            if (isset($colorMedia[$cKey])) {
                continue;
            }

            $cSpec = is_array($specColorMedia[$cKey] ?? null) ? $specColorMedia[$cKey] : [];
            $vFront = Product::resolveStorageUrl($variant->image_url) ?: $media['front']['url'];
            $vBack = Product::resolveStorageUrl($variant->back_image_url) ?: $media['back']['url'] ?: $vFront;
            $vSide = Product::resolveStorageUrl($variant->side_image_url) ?: $media['side']['url'] ?: $vFront;

            $colorMedia[$cKey] = [
                'front' => $buildAngle($vFront, $cSpec['front'] ?? ($specMedia['front'] ?? []), $vFront),
                'back' => $buildAngle($vBack, $cSpec['back'] ?? ($specMedia['back'] ?? []), $vFront),
                'side' => [
                    'url' => $vSide ?: Product::resolveStorageUrl($cSpec['side']['url'] ?? null) ?: $vFront,
                    'width' => (int) ($cSpec['side']['width'] ?? ($specMedia['side']['width'] ?? 138)),
                    'height' => (int) ($cSpec['side']['height'] ?? ($specMedia['side']['height'] ?? 542)),
                    'body_width' => (int) ($cSpec['side']['body_width'] ?? ($specMedia['side']['body_width'] ?? 98)),
                ],
            ];
        }

        $care = $this->care_instructions
            ?: $this->fabricSpecification?->care_instructions
            ?: ($specs['Care'] ?? $specs['Perawatan'] ?? '30° wash');

        $sortOrder = (int) ($this->sort_order > 0 ? $this->sort_order : ($specs['sort_order'] ?? $this->id));

        return [
            'sort_order' => $sortOrder,
            'care' => (string) $care,
            'media' => $media,
            'color_media' => $colorMedia,
        ];
    }
}
