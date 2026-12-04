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
        $compareAt = $this->variants->first()?->compare_at_price;
        $discountPct = ($compareAt && $compareAt > $minPrice) ? (int) round((($compareAt - $minPrice) / $compareAt) * 100) : 0;

        $featured = $this->featured_image_url 
            ?: ($this->variants->first(fn ($v) => ! empty($v->image_url))?->image_url 
            ?? 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=900&auto=format&fit=crop&q=80');

        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'subtitle' => $this->subtitle ?: ($this->fabricSpecification ? "{$this->fabricSpecification->material} • {$this->fabricSpecification->gramasi}" : ''),
            'badge' => $this->badge,
            'rating' => (float) ($this->rating ?? 0.0),
            'review_count' => (int) ($this->review_count ?? 0),
            'sold_count' => (int) ($this->sold_count ?: 0),
            'material' => $this->material ?: $this->fabricSpecification?->material ?: 'Premium Cotton',
            'gsm' => $this->gsm ?: ($this->fabricSpecification?->gramasi ? (int) filter_var($this->fabricSpecification->gramasi, FILTER_SANITIZE_NUMBER_INT) : 300),
            'fit' => $this->fit ?: $this->fabricSpecification?->fit_cutting ?: 'Modern Fit',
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
        if (empty($specs['wardrobe_media']) && empty($specs['wardrobe_color_media'])) {
            return null;
        }

        $resolveSet = static function (array $set): array {
            $out = [];
            foreach (['front', 'back', 'side'] as $angle) {
                if (isset($set[$angle]) && is_array($set[$angle])) {
                    $item = $set[$angle];
                    $url = (string) ($item['url'] ?? '');
                    if ($url !== '' && ! str_starts_with($url, 'http://') && ! str_starts_with($url, 'https://')) {
                        $trimmed = ltrim($url, '/');
                        $item['url'] = str_starts_with($trimmed, 'storage/') ? asset($trimmed) : asset('storage/'.$trimmed);
                    }
                    $out[$angle] = $item;
                }
            }

            return $out;
        };

        $colorMedia = [];
        if (! empty($specs['wardrobe_color_media']) && is_array($specs['wardrobe_color_media'])) {
            foreach ($specs['wardrobe_color_media'] as $colorKey => $set) {
                if (is_array($set)) {
                    $colorMedia[$colorKey] = $resolveSet($set);
                }
            }
        }

        return [
            'sort_order' => (int) ($specs['sort_order'] ?? $this->id),
            'care' => (string) ($specs['Care'] ?? $specs['care'] ?? ''),
            'media' => ! empty($specs['wardrobe_media']) && is_array($specs['wardrobe_media'])
                ? $resolveSet($specs['wardrobe_media'])
                : null,
            'color_media' => $colorMedia,
        ];
    }
}
