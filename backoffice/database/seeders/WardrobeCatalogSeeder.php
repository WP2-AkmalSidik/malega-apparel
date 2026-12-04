<?php

namespace Database\Seeders;

use App\Enums\ProductStatus;
use App\Enums\StockMovementType;
use App\Enums\VoucherType;
use App\Models\Category;
use App\Models\InventoryItem;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\ProductVariant;
use App\Models\StockMovement;
use App\Models\Voucher;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class WardrobeCatalogSeeder extends Seeder
{
    private const SIZES = ['XS', 'S', 'M', 'L', 'XL'];

    /**
     * Seed the 8 Wardrobe Rail products from storefront-v2 into Backoffice.
     */
    public function run(): void
    {
        DB::transaction(function () {
            $categories = [
                'tees' => Category::updateOrCreate(
                    ['slug' => 'tees'],
                    [
                        'name' => 'Tees',
                        'description' => 'Heavyweight cotton jersey and boxy essential tees.',
                        'sort_order' => 1,
                        'is_active' => true,
                    ]
                ),
                'shirts' => Category::updateOrCreate(
                    ['slug' => 'shirts'],
                    [
                        'name' => 'Shirts',
                        'description' => 'Soft-washed oxford and tailored shirting.',
                        'sort_order' => 2,
                        'is_active' => true,
                    ]
                ),
                'knitwear' => Category::updateOrCreate(
                    ['slug' => 'knitwear'],
                    [
                        'name' => 'Knitwear',
                        'description' => 'Brushed lambswool and structured knitwear.',
                        'sort_order' => 3,
                        'is_active' => true,
                    ]
                ),
                'fleece' => Category::updateOrCreate(
                    ['slug' => 'fleece'],
                    [
                        'name' => 'Fleece',
                        'description' => 'Loopback cotton and heavy brushed fleece.',
                        'sort_order' => 4,
                        'is_active' => true,
                    ]
                ),
            ];

            $productsData = [
                [
                    'slug' => 'heavyweight-tee-ecru',
                    'sort_order' => 1,
                    'name' => 'Heavyweight Tee',
                    'category_slug' => 'tees',
                    'price_idr' => 189000,
                    'description' => 'Dense 280gsm cotton jersey, garment-washed for a broken-in hand. A dropped shoulder and a ribbed neck that keeps its shape wash after wash.',
                    'material' => '100% cotton, 280gsm',
                    'gsm' => 280,
                    'fit' => 'Relaxed',
                    'care' => '30° wash, dry flat',
                    'featured_image' => 'products/wardrobe/front-1.webp',
                    'colors' => [
                        [
                            'color_id' => 'ecru',
                            'name' => 'Ecru',
                            'hex' => '#e6e0d2',
                            'sku_prefix' => 'MLG-HVY-ECR',
                            'sold_out' => ['XL'],
                            'media' => [
                                'front' => ['url' => 'products/wardrobe/front-1.webp', 'width' => 428, 'height' => 537, 'body_width' => 388],
                                'back' => ['url' => 'products/wardrobe/back-1.webp', 'width' => 428, 'height' => 537, 'body_width' => 388],
                                'side' => ['url' => 'products/wardrobe/side-1.webp', 'width' => 129, 'height' => 544, 'body_width' => 89],
                            ],
                        ],
                        [
                            'color_id' => 'espresso',
                            'name' => 'Espresso',
                            'hex' => '#564238',
                            'sku_prefix' => 'MLG-HVY-ESP',
                            'sold_out' => ['XS'],
                            'media' => [
                                'front' => ['url' => 'products/wardrobe/front-1-espresso.webp', 'width' => 428, 'height' => 537, 'body_width' => 388],
                                'back' => ['url' => 'products/wardrobe/back-1-espresso.webp', 'width' => 426, 'height' => 531, 'body_width' => 386],
                                'side' => ['url' => 'products/wardrobe/side-1-espresso.webp', 'width' => 129, 'height' => 544, 'body_width' => 89],
                            ],
                        ],
                    ],
                ],
                [
                    'slug' => 'breton-long-sleeve-navy',
                    'sort_order' => 2,
                    'name' => 'Breton Long Sleeve',
                    'category_slug' => 'tees',
                    'price_idr' => 269000,
                    'description' => 'Tightly knit cotton in a classic stripe. A wide boat neck, a straight body and long sleeves made to be pushed up.',
                    'material' => '100% cotton jersey',
                    'gsm' => 260,
                    'fit' => 'Regular',
                    'care' => '30° wash',
                    'featured_image' => 'products/wardrobe/front-2.webp',
                    'colors' => [
                        [
                            'color_id' => 'navy',
                            'name' => 'Navy',
                            'hex' => '#2e3a5c',
                            'sku_prefix' => 'MLG-BRT-NVY',
                            'sold_out' => ['XS'],
                            'media' => [
                                'front' => ['url' => 'products/wardrobe/front-2.webp', 'width' => 413, 'height' => 529, 'body_width' => 373],
                                'back' => ['url' => 'products/wardrobe/back-2.webp', 'width' => 413, 'height' => 529, 'body_width' => 373],
                                'side' => ['url' => 'products/wardrobe/side-2.webp', 'width' => 133, 'height' => 543, 'body_width' => 93],
                            ],
                        ],
                    ],
                ],
                [
                    'slug' => 'oxford-shirt-sky',
                    'sort_order' => 3,
                    'name' => 'Oxford Shirt',
                    'category_slug' => 'shirts',
                    'price_idr' => 329000,
                    'description' => 'Soft-washed oxford cloth with a button-down collar, a single chest pocket and a curved hem that sits well tucked or out.',
                    'material' => '100% cotton oxford',
                    'gsm' => 220,
                    'fit' => 'Regular',
                    'care' => '40° wash, warm iron',
                    'featured_image' => 'products/wardrobe/front-3.webp',
                    'colors' => [
                        [
                            'color_id' => 'sky',
                            'name' => 'Sky',
                            'hex' => '#a9c2e2',
                            'sku_prefix' => 'MLG-OXF-SKY',
                            'sold_out' => [],
                            'media' => [
                                'front' => ['url' => 'products/wardrobe/front-3.webp', 'width' => 418, 'height' => 531, 'body_width' => 378],
                                'back' => ['url' => 'products/wardrobe/back-3.webp', 'width' => 418, 'height' => 531, 'body_width' => 378],
                                'side' => ['url' => 'products/wardrobe/side-3.webp', 'width' => 151, 'height' => 549, 'body_width' => 111],
                            ],
                        ],
                    ],
                ],
                [
                    'slug' => 'lambswool-cardigan-olive',
                    'sort_order' => 4,
                    'name' => 'Lambswool Cardigan',
                    'category_slug' => 'knitwear',
                    'price_idr' => 549000,
                    'description' => 'Brushed lambswool in a chunky knit. A deep V-neck, five corozo buttons and ribbed cuffs that hold their shape.',
                    'material' => '100% lambswool',
                    'gsm' => 420,
                    'fit' => 'Relaxed',
                    'care' => 'Hand wash cold',
                    'featured_image' => 'products/wardrobe/front-4.webp',
                    'colors' => [
                        [
                            'color_id' => 'olive',
                            'name' => 'Olive',
                            'hex' => '#5f6b3b',
                            'sku_prefix' => 'MLG-LMB-OLV',
                            'sold_out' => ['XS', 'S'],
                            'media' => [
                                'front' => ['url' => 'products/wardrobe/front-4.webp', 'width' => 425, 'height' => 538, 'body_width' => 385],
                                'back' => ['url' => 'products/wardrobe/back-4.webp', 'width' => 425, 'height' => 538, 'body_width' => 385],
                                'side' => ['url' => 'products/wardrobe/side-4.webp', 'width' => 148, 'height' => 534, 'body_width' => 108],
                            ],
                        ],
                    ],
                ],
                [
                    'slug' => 'loopback-crew-rust',
                    'sort_order' => 5,
                    'name' => 'Loopback Crew',
                    'category_slug' => 'fleece',
                    'price_idr' => 299000,
                    'description' => 'Loopback cotton fleece with a dry, slightly raw handle. Dropped shoulders, ribbed trims and a body cut a little roomy.',
                    'material' => '100% cotton loopback',
                    'gsm' => 360,
                    'fit' => 'Roomy',
                    'care' => '30° wash',
                    'featured_image' => 'products/wardrobe/front-5.webp',
                    'colors' => [
                        [
                            'color_id' => 'rust',
                            'name' => 'Rust',
                            'hex' => '#a6603f',
                            'sku_prefix' => 'MLG-LPB-RST',
                            'sold_out' => ['XS'],
                            'media' => [
                                'front' => ['url' => 'products/wardrobe/front-5.webp', 'width' => 425, 'height' => 522, 'body_width' => 385],
                                'back' => ['url' => 'products/wardrobe/back-5.webp', 'width' => 425, 'height' => 522, 'body_width' => 385],
                                'side' => ['url' => 'products/wardrobe/side-5.webp', 'width' => 139, 'height' => 537, 'body_width' => 99],
                            ],
                        ],
                    ],
                ],
                [
                    'slug' => 'fleece-hoodie-heather',
                    'sort_order' => 6,
                    'name' => 'Fleece Hoodie',
                    'category_slug' => 'fleece',
                    'price_idr' => 389000,
                    'description' => 'Heavy brushed fleece, soft on the inside. A double-layer hood, flat drawcords and a deep kangaroo pocket.',
                    'material' => '80% cotton, 20% recycled poly',
                    'gsm' => 380,
                    'fit' => 'Relaxed',
                    'care' => '30° wash',
                    'featured_image' => 'products/wardrobe/front-6.webp',
                    'colors' => [
                        [
                            'color_id' => 'heather',
                            'name' => 'Heather',
                            'hex' => '#b7b8ba',
                            'sku_prefix' => 'MLG-FLC-HTH',
                            'sold_out' => ['L'],
                            'media' => [
                                'front' => ['url' => 'products/wardrobe/front-6.webp', 'width' => 425, 'height' => 545, 'body_width' => 385],
                                'back' => ['url' => 'products/wardrobe/back-6.webp', 'width' => 425, 'height' => 545, 'body_width' => 385],
                                'side' => ['url' => 'products/wardrobe/side-6.webp', 'width' => 189, 'height' => 545, 'body_width' => 149],
                            ],
                        ],
                    ],
                ],
                [
                    'slug' => 'garment-dyed-crew-stone',
                    'sort_order' => 7,
                    'name' => 'Garment-Dyed Crew',
                    'category_slug' => 'fleece',
                    'price_idr' => 349000,
                    'description' => 'Dyed after sewing, so every seam takes the colour a little differently. Mid-weight fleece with ribbed trims.',
                    'material' => '100% cotton fleece',
                    'gsm' => 340,
                    'fit' => 'Regular',
                    'care' => '30° wash, inside out',
                    'featured_image' => 'products/wardrobe/front-7.webp',
                    'colors' => [
                        [
                            'color_id' => 'stone',
                            'name' => 'Stone',
                            'hex' => '#c9c8b8',
                            'sku_prefix' => 'MLG-GDC-STN',
                            'sold_out' => [],
                            'media' => [
                                'front' => ['url' => 'products/wardrobe/front-7.webp', 'width' => 422, 'height' => 537, 'body_width' => 382],
                                'back' => ['url' => 'products/wardrobe/back-7.webp', 'width' => 422, 'height' => 537, 'body_width' => 382],
                                'side' => ['url' => 'products/wardrobe/side-7.webp', 'width' => 139, 'height' => 547, 'body_width' => 99],
                            ],
                        ],
                    ],
                ],
                [
                    'slug' => 'boxy-tee-black',
                    'sort_order' => 8,
                    'name' => 'Boxy Tee',
                    'category_slug' => 'tees',
                    'price_idr' => 189000,
                    'description' => 'A wide, cropped tee in heavyweight jersey. Boxy through the body with a slightly raised neckline.',
                    'material' => '100% cotton, 260gsm',
                    'gsm' => 260,
                    'fit' => 'Boxy, cropped',
                    'care' => '30° wash',
                    'featured_image' => 'products/wardrobe/front-8.webp',
                    'colors' => [
                        [
                            'color_id' => 'black',
                            'name' => 'Black',
                            'hex' => '#1f1f20',
                            'sku_prefix' => 'MLG-BXY-BLK',
                            'sold_out' => ['XS'],
                            'media' => [
                                'front' => ['url' => 'products/wardrobe/front-8.webp', 'width' => 420, 'height' => 529, 'body_width' => 380],
                                'back' => ['url' => 'products/wardrobe/back-8.webp', 'width' => 420, 'height' => 529, 'body_width' => 380],
                                'side' => ['url' => 'products/wardrobe/side-8.webp', 'width' => 134, 'height' => 545, 'body_width' => 94],
                            ],
                        ],
                    ],
                ],
            ];

            foreach ($productsData as $item) {
                $primaryColor = $item['colors'][0];
                $colorMediaMap = [];
                foreach ($item['colors'] as $c) {
                    $colorMediaMap[$c['color_id']] = $c['media'];
                }

                $product = Product::updateOrCreate(
                    ['slug' => $item['slug']],
                    [
                        'category_id' => $categories[$item['category_slug']]->id,
                        'name' => $item['name'],
                        'subtitle' => $primaryColor['name'],
                        'badge' => 'CURATED WARDROBE',
                        'rating' => 4.90,
                        'review_count' => 12,
                        'sold_count' => 35 + ($item['sort_order'] * 7),
                        'description' => $item['description'],
                        'material' => $item['material'],
                        'gsm' => $item['gsm'],
                        'fit' => $item['fit'],
                        'care_instructions' => $item['care'],
                        'origin' => 'Bandung, Indonesia',
                        'features' => [$item['material'], "Fit: {$item['fit']}", "Care: {$item['care']}"],
                        'specifications' => [
                            'Fabric' => $item['material'],
                            'Fit' => $item['fit'],
                            'Care' => $item['care'],
                            'sort_order' => $item['sort_order'],
                            'wardrobe_media' => $primaryColor['media'],
                            'wardrobe_color_media' => $colorMediaMap,
                        ],
                        'status' => ProductStatus::Active,
                        'sort_order' => $item['sort_order'],
                        'featured_image' => $item['featured_image'],
                        'back_image' => $primaryColor['media']['back']['url'],
                        'side_image' => $primaryColor['media']['side']['url'],
                    ]
                );

                // Gallery images
                if ($product->images()->count() === 0) {
                    ProductImage::create([
                        'product_id' => $product->id,
                        'image_path' => $primaryColor['media']['front']['url'],
                        'sort_order' => 1,
                        'is_primary' => true,
                    ]);
                    ProductImage::create([
                        'product_id' => $product->id,
                        'image_path' => $primaryColor['media']['back']['url'],
                        'sort_order' => 2,
                        'is_primary' => false,
                    ]);
                }

                // Variants & Inventory
                foreach ($item['colors'] as $color) {
                    foreach (self::SIZES as $idx => $size) {
                        $sku = "{$color['sku_prefix']}-{$size}";
                        $stockQty = in_array($size, $color['sold_out'], true) ? 0 : (8 + $idx * 3);

                        $hasPromo = in_array($item['sort_order'], [1, 2, 6], true);
                        $compareAt = $hasPromo ? (int) (ceil(($item['price_idr'] * 1.18) / 1000) * 1000) : null;

                        $variant = ProductVariant::updateOrCreate(
                            ['sku' => $sku],
                            [
                                'product_id' => $product->id,
                                'title' => "{$color['name']} - {$size}",
                                'color_name' => $color['name'],
                                'color_hex' => $color['hex'],
                                'size' => $size,
                                'image_url' => $color['media']['front']['url'],
                                'back_image_url' => $color['media']['back']['url'],
                                'side_image_url' => $color['media']['side']['url'],
                                'price' => $item['price_idr'],
                                'compare_at_price' => $compareAt,
                                'cost_price' => (int) round($item['price_idr'] * 0.45),
                                'weight_grams' => 350,
                                'is_active' => true,
                            ]
                        );

                        $inventory = InventoryItem::firstOrCreate(
                            ['variant_id' => $variant->id],
                            [
                                'on_hand' => $stockQty,
                                'reserved' => 0,
                                'low_stock_threshold' => 5,
                            ]
                        );

                        if ($inventory->wasRecentlyCreated && $stockQty > 0) {
                            StockMovement::create([
                                'inventory_item_id' => $inventory->id,
                                'type' => StockMovementType::Inbound,
                                'quantity_change' => $stockQty,
                                'on_hand_before' => 0,
                                'on_hand_after' => $stockQty,
                                'reserved_before' => 0,
                                'reserved_after' => 0,
                                'reference_note' => 'Initial Wardrobe Catalog Seed',
                                'created_at' => now(),
                            ]);
                        }
                    }
                }
            }

            // Ensure MALEGA10 promo voucher exists for storefront-v2 checkout
            Voucher::updateOrCreate(
                ['code' => 'MALEGA10'],
                [
                    'name' => 'Malega Welcome 10%',
                    'description' => 'Diskon spesial 10% untuk pembelian koleksi Malega Wardrobe.',
                    'type' => VoucherType::Percentage,
                    'amount' => 10,
                    'max_discount_amount' => 150000,
                    'min_order_amount' => 100000,
                    'usage_limit_total' => 1000,
                    'usage_limit_per_user' => 10,
                    'valid_from' => now()->subDay(),
                    'valid_until' => now()->addYear(),
                    'is_active' => true,
                    'is_public' => true,
                    'allow_guest' => true,
                ]
            );
        });
    }
}
