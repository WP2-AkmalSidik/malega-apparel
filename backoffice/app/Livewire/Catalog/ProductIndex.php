<?php

namespace App\Livewire\Catalog;

use App\Actions\Catalog\CreateProductAction;
use App\Actions\Catalog\DeleteProductAction;
use App\Actions\Catalog\UpdateProductAction;
use App\Enums\ProductStatus;
use App\Models\Category;
use App\Models\FabricSpecification;
use App\Models\Product;
use Illuminate\Validation\ValidationException;
use Livewire\Attributes\Layout;
use Livewire\Attributes\Title;
use Livewire\Component;
use Livewire\WithFileUploads;
use Livewire\WithPagination;

#[Title('Katalog Produk | Malega Apparel Backoffice')]
#[Layout('layouts.app')]
class ProductIndex extends Component
{
    use WithFileUploads;
    use WithPagination;

    public string $search = '';

    public string $categoryFilter = 'all';

    public string $statusFilter = 'all';

    // Modal Form State
    public bool $isEditing = false;

    public ?int $editingProductId = null;

    public ?int $category_id = null;

    public ?int $fabric_spec_id = null;

    public string $name = '';

    public string $slug = '';

    public ?string $description = null;

    public ?string $material = null;

    public ?int $gsm = null;

    public ?string $fit = null;

    public ?string $care_instructions = null;

    public int $sort_order = 0;

    public string $status = 'active';

    public ?string $featured_image = null;

    public ?string $back_image = null;

    public ?string $side_image = null;

    /**
     * Size format type: 'letter' (Abjad) or 'numeric' (Angka/Nomor).
     */
    public string $sizeType = 'letter';

    /**
     * Uploaded main product image files (front, back, side) from device.
     */
    public $featured_image_file = null;

    public $back_image_file = null;

    public $side_image_file = null;

    /**
     * Uploaded variant image files (front, back, side) from device.
     *
     * @var array<int, mixed>
     */
    public array $variant_image_files = [];

    /** @var array<int, mixed> */
    public array $variant_back_image_files = [];

    /** @var array<int, mixed> */
    public array $variant_side_image_files = [];

    /**
     * List of variants for the product form.
     *
     * @var array<int, array{id?: int|null, sku: string, title: string, color_name?: string|null, color_hex?: string|null, size?: string|null, image_url?: string|null, back_image_url?: string|null, side_image_url?: string|null, price: int|string, compare_at_price?: int|string|null, cost_price?: int|string|null, weight_grams: int, is_active: bool}>
     */
    public array $variants = [];

    // Delete Modal State
    public ?int $deletingProductId = null;

    public string $deletingProductName = '';

    /**
     * Define the custom pagination view.
     */
    public function paginationView(): string
    {
        return 'vendor.pagination.custom';
    }

    /**
     * Reset pagination on search or filter change.
     */
    public function updatedSearch(): void
    {
        $this->resetPage();
    }

    public function updatedCategoryFilter(): void
    {
        $this->resetPage();
    }

    public function updatedStatusFilter(): void
    {
        $this->resetPage();
    }

    /**
     * Auto-fill material, gsm, fit, and care_instructions when a FabricSpecification template is chosen.
     */
    public function updatedFabricSpecId($value): void
    {
        if (empty($value)) {
            return;
        }

        $spec = FabricSpecification::find((int) $value);
        if (! $spec) {
            return;
        }

        $this->material = $spec->material;
        $this->fit = $spec->fit_cutting;
        $this->care_instructions = $spec->care_instructions;
        $parsedGsm = (int) filter_var($spec->gramasi, FILTER_SANITIZE_NUMBER_INT);
        if ($parsedGsm > 0) {
            $this->gsm = $parsedGsm;
        }
    }

    /**
     * Handle size type toggle (Abjad vs Angka).
     */
    public function updatedSizeType(string $value): void
    {
        if ($value === 'numeric') {
            foreach ($this->variants as &$v) {
                if (! empty($v['size']) && ! is_numeric($v['size'])) {
                    $v['size'] = '30';
                    $v['title'] = ($v['color_name'] ? $v['color_name'].' - ' : 'Size ').'30';
                }
            }
        } else {
            foreach ($this->variants as &$v) {
                if (! empty($v['size']) && is_numeric($v['size'])) {
                    $v['size'] = 'L';
                    $v['title'] = ($v['color_name'] ? $v['color_name'].' - ' : 'Ukuran ').'L';
                }
            }
        }
        unset($v);
    }

    /**
     * Add a new variant row (inheriting color & pricing from the last row if present).
     */
    public function addVariant(): void
    {
        $defaultSize = $this->sizeType === 'numeric' ? '30' : 'L';
        $last = end($this->variants) ?: [];
        $colorName = $last['color_name'] ?? 'Onyx Black';

        $this->variants[] = [
            'id' => null,
            'sku' => '',
            'title' => ($colorName ? "{$colorName} - " : '').$defaultSize,
            'color_name' => $colorName,
            'color_hex' => $last['color_hex'] ?? '#0B132B',
            'size' => $defaultSize,
            'image_url' => $last['image_url'] ?? '',
            'back_image_url' => $last['back_image_url'] ?? '',
            'side_image_url' => $last['side_image_url'] ?? '',
            'price' => $last['price'] ?? 299000,
            'compare_at_price' => $last['compare_at_price'] ?? null,
            'cost_price' => $last['cost_price'] ?? null,
            'weight_grams' => $last['weight_grams'] ?? 250,
            'is_active' => true,
        ];
    }

    /**
     * Remove a variant row from the form.
     */
    public function removeVariant(int $index): void
    {
        if (count($this->variants) > 1) {
            unset($this->variants[$index]);
            $this->variants = array_values($this->variants);
        } else {
            $this->dispatch('toast', [
                'type' => 'warning',
                'title' => 'Perhatian',
                'message' => 'Produk wajib memiliki minimal satu varian SKU.',
            ]);
        }
    }

    /**
     * Quick generator for standard letter sizes (XS, S, M, L, XL).
     */
    public function generateStandardSizes(): void
    {
        $baseSku = strtoupper(substr(preg_replace('/[^A-Za-z0-9]/', '', $this->name ?: 'MLG'), 0, 6));
        $first = $this->variants[0] ?? [];
        $defaultPrice = ! empty($first['price']) ? (int) $first['price'] : 299000;
        $defaultCompareAt = ! empty($first['compare_at_price']) ? (int) $first['compare_at_price'] : null;
        $defaultColor = ! empty($first['color_name']) ? $first['color_name'] : 'Onyx Black';
        $defaultHex = ! empty($first['color_hex']) ? $first['color_hex'] : '#0B132B';
        $defaultImg = $first['image_url'] ?? '';
        $defaultBack = $first['back_image_url'] ?? '';
        $defaultSide = $first['side_image_url'] ?? '';

        $sizes = ['XS', 'S', 'M', 'L', 'XL'];
        $generated = [];
        foreach ($sizes as $sz) {
            $generated[] = [
                'id' => null,
                'sku' => "{$baseSku}-{$sz}",
                'title' => "{$defaultColor} - {$sz}",
                'color_name' => $defaultColor,
                'color_hex' => $defaultHex,
                'size' => $sz,
                'image_url' => $defaultImg,
                'back_image_url' => $defaultBack,
                'side_image_url' => $defaultSide,
                'price' => $defaultPrice,
                'compare_at_price' => $defaultCompareAt,
                'cost_price' => null,
                'weight_grams' => 300,
                'is_active' => true,
            ];
        }
        $this->variants = $generated;

        $this->dispatch('toast', [
            'type' => 'info',
            'title' => 'Varian Abjad Dibuat',
            'message' => '5 varian ukuran abjad (XS, S, M, L, XL) berhasil dibuat.',
        ]);
    }

    /**
     * Quick generator for standard number sizes (28, 30, 32, 34, 36).
     */
    public function generateNumberSizes(): void
    {
        $baseSku = strtoupper(substr(preg_replace('/[^A-Za-z0-9]/', '', $this->name ?: 'MLG'), 0, 6));
        $first = $this->variants[0] ?? [];
        $defaultPrice = ! empty($first['price']) ? (int) $first['price'] : 349000;
        $defaultCompareAt = ! empty($first['compare_at_price']) ? (int) $first['compare_at_price'] : null;
        $defaultColor = ! empty($first['color_name']) ? $first['color_name'] : 'Raw Indigo';
        $defaultHex = ! empty($first['color_hex']) ? $first['color_hex'] : '#1A2A4E';
        $defaultImg = $first['image_url'] ?? '';
        $defaultBack = $first['back_image_url'] ?? '';
        $defaultSide = $first['side_image_url'] ?? '';

        $sizes = ['28', '30', '32', '34', '36'];
        $generated = [];
        foreach ($sizes as $sz) {
            $generated[] = [
                'id' => null,
                'sku' => "{$baseSku}-{$sz}",
                'title' => "{$defaultColor} - Size {$sz}",
                'color_name' => $defaultColor,
                'color_hex' => $defaultHex,
                'size' => $sz,
                'image_url' => $defaultImg,
                'back_image_url' => $defaultBack,
                'side_image_url' => $defaultSide,
                'price' => $defaultPrice,
                'compare_at_price' => $defaultCompareAt,
                'cost_price' => null,
                'weight_grams' => 450,
                'is_active' => true,
            ];
        }
        $this->variants = $generated;

        $this->dispatch('toast', [
            'type' => 'info',
            'title' => 'Varian Nomor Dibuat',
            'message' => '5 varian ukuran angka (28, 30, 32, 34, 36) berhasil dibuat.',
        ]);
    }

    /**
     * Open create product modal.
     */
    public function openCreateModal(): void
    {
        $this->resetValidation();
        $firstCategory = Category::active()->orderBy('sort_order')->first();
        $firstSpec = FabricSpecification::where('is_active', true)->first();

        $this->reset([
            'editingProductId',
            'name',
            'slug',
            'description',
            'material',
            'gsm',
            'fit',
            'care_instructions',
            'featured_image',
            'back_image',
            'side_image',
            'featured_image_file',
            'back_image_file',
            'side_image_file',
            'variant_image_files',
            'variant_back_image_files',
            'variant_side_image_files',
        ]);

        $this->category_id = $firstCategory?->id;
        $this->fabric_spec_id = $firstSpec?->id;
        if ($firstSpec) {
            $this->updatedFabricSpecId($firstSpec->id);
        }
        $this->sort_order = ((int) Product::max('sort_order')) + 1;
        $this->status = 'active';
        $this->sizeType = 'letter';
        $this->isEditing = false;

        $this->variants = [
            [
                'id' => null,
                'sku' => '',
                'title' => 'Onyx Black - L',
                'color_name' => 'Onyx Black',
                'color_hex' => '#0B132B',
                'size' => 'L',
                'image_url' => '',
                'back_image_url' => '',
                'side_image_url' => '',
                'price' => 299000,
                'compare_at_price' => null,
                'cost_price' => null,
                'weight_grams' => 300,
                'is_active' => true,
            ],
        ];

        $this->dispatch('open-modal-product-modal');
    }

    /**
     * Open edit product modal with existing data and variants.
     */
    public function openEditModal(int $id): void
    {
        $this->resetValidation();
        $product = Product::with(['variants', 'fabricSpecification'])->findOrFail($id);

        $this->editingProductId = $product->id;
        $this->category_id = $product->category_id;
        $this->fabric_spec_id = $product->fabric_spec_id;
        $this->name = $product->name;
        $this->slug = $product->slug;
        $this->description = $product->description;
        $this->material = $product->material ?: $product->fabricSpecification?->material;
        $this->gsm = $product->gsm ?: ($product->fabricSpecification?->gramasi ? (int) filter_var($product->fabricSpecification->gramasi, FILTER_SANITIZE_NUMBER_INT) : null);
        $this->fit = $product->fit ?: $product->fabricSpecification?->fit_cutting;
        $this->care_instructions = $product->care_instructions ?: $product->fabricSpecification?->care_instructions ?: ($product->specifications['Care'] ?? null);
        $this->sort_order = (int) ($product->sort_order ?: ($product->specifications['sort_order'] ?? 0));
        $this->status = $product->status->value;
        $this->featured_image = $product->featured_image;
        $this->back_image = $product->back_image;
        $this->side_image = $product->side_image;
        $this->featured_image_file = null;
        $this->back_image_file = null;
        $this->side_image_file = null;
        $this->variant_image_files = [];
        $this->variant_back_image_files = [];
        $this->variant_side_image_files = [];
        $this->isEditing = true;

        $firstSize = $product->variants->first()?->size ?? '';
        $this->sizeType = is_numeric($firstSize) ? 'numeric' : 'letter';

        $this->variants = $product->variants->map(fn ($v) => [
            'id' => $v->id,
            'sku' => $v->sku,
            'title' => $v->title,
            'color_name' => $v->color_name ?? '',
            'color_hex' => $v->color_hex ?? '#0B132B',
            'size' => $v->size ?? '',
            'image_url' => $v->image_url ?? '',
            'back_image_url' => $v->back_image_url ?? '',
            'side_image_url' => $v->side_image_url ?? '',
            'price' => $v->price,
            'compare_at_price' => $v->compare_at_price,
            'cost_price' => $v->cost_price,
            'weight_grams' => $v->weight_grams,
            'is_active' => $v->is_active,
        ])->toArray();

        if (empty($this->variants)) {
            $this->addVariant();
        }

        $this->dispatch('open-modal-product-modal');
    }

    /**
     * Save product (create or update).
     */
    public function saveProduct(CreateProductAction $createAction, UpdateProductAction $updateAction): void
    {
        $this->validate([
            'category_id' => ['required', 'exists:categories,id'],
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'material' => ['nullable', 'string', 'max:255'],
            'gsm' => ['nullable', 'integer', 'min:50', 'max:2000'],
            'fit' => ['nullable', 'string', 'max:100'],
            'care_instructions' => ['nullable', 'string', 'max:255'],
            'sort_order' => ['nullable', 'integer', 'min:0'],
            'status' => ['required', 'in:draft,active,inactive,archived'],
            'featured_image_file' => ['nullable', 'image', 'max:5120'],
            'back_image_file' => ['nullable', 'image', 'max:5120'],
            'side_image_file' => ['nullable', 'image', 'max:5120'],
            'variants' => ['required', 'array', 'min:1'],
            'variants.*.sku' => ['required', 'string', 'max:64'],
            'variants.*.title' => ['required', 'string', 'max:255'],
            'variants.*.color_name' => ['nullable', 'string', 'max:64'],
            'variants.*.color_hex' => ['nullable', 'string', 'max:16'],
            'variants.*.size' => ['nullable', 'string', 'max:32'],
            'variants.*.image_url' => ['nullable', 'string', 'max:1000'],
            'variants.*.back_image_url' => ['nullable', 'string', 'max:1000'],
            'variants.*.side_image_url' => ['nullable', 'string', 'max:1000'],
            'variants.*.price' => ['required', 'numeric', 'min:0'],
            'variants.*.compare_at_price' => ['nullable', 'numeric', 'min:0'],
            'variants.*.weight_grams' => ['required', 'integer', 'min:1'],
            'variants.*.is_active' => ['boolean'],
        ]);

        // 1. Process Main Product Images (Front, Back, Side)
        $featuredImagePath = $this->featured_image;
        if ($this->featured_image_file) {
            $featuredImagePath = $this->featured_image_file->store('products/wardrobe', 'public');
        }

        $backImagePath = $this->back_image;
        if ($this->back_image_file) {
            $backImagePath = $this->back_image_file->store('products/wardrobe', 'public');
        }

        $sideImagePath = $this->side_image;
        if ($this->side_image_file) {
            $sideImagePath = $this->side_image_file->store('products/wardrobe', 'public');
        }

        // 2. Process Variant Images Uploads (Front, Back, Side) without 'storage/' prefix
        $processedVariants = $this->variants;
        foreach ($processedVariants as $idx => &$variant) {
            if (isset($this->variant_image_files[$idx]) && is_object($this->variant_image_files[$idx])) {
                $variant['image_url'] = $this->variant_image_files[$idx]->store('products/variants', 'public');
            }
            if (isset($this->variant_back_image_files[$idx]) && is_object($this->variant_back_image_files[$idx])) {
                $variant['back_image_url'] = $this->variant_back_image_files[$idx]->store('products/variants', 'public');
            }
            if (isset($this->variant_side_image_files[$idx]) && is_object($this->variant_side_image_files[$idx])) {
                $variant['side_image_url'] = $this->variant_side_image_files[$idx]->store('products/variants', 'public');
            }
            if (empty($variant['title'])) {
                $colorLabel = ! empty($variant['color_name']) ? trim((string) $variant['color_name']) : 'Standard';
                $sizeLabel = ! empty($variant['size']) ? trim((string) $variant['size']) : 'All Size';
                $variant['title'] = "{$colorLabel} - {$sizeLabel}";
            }
        }
        unset($variant);

        $payload = [
            'category_id' => (int) $this->category_id,
            'fabric_spec_id' => $this->fabric_spec_id ? (int) $this->fabric_spec_id : null,
            'name' => $this->name,
            'slug' => $this->slug ?: null,
            'description' => $this->description ?: null,
            'material' => $this->material ?: null,
            'gsm' => $this->gsm ?: null,
            'fit' => $this->fit ?: null,
            'care_instructions' => $this->care_instructions ?: null,
            'sort_order' => (int) $this->sort_order,
            'status' => ProductStatus::from($this->status),
            'featured_image' => $featuredImagePath ?: null,
            'back_image' => $backImagePath ?: null,
            'side_image' => $sideImagePath ?: null,
            'variants' => $processedVariants,
        ];

        try {
            if ($this->isEditing && $this->editingProductId) {
                $product = Product::findOrFail($this->editingProductId);
                $updateAction->execute($product, $payload);

                $this->dispatch('toast', [
                    'type' => 'success',
                    'title' => 'Produk Diperbarui',
                    'message' => "Produk '{$this->name}' beserta variannya berhasil diperbarui.",
                ]);
            } else {
                $createAction->execute($payload);

                $this->dispatch('toast', [
                    'type' => 'success',
                    'title' => 'Produk Ditambahkan',
                    'message' => "Produk '{$this->name}' beserta variannya berhasil dibuat.",
                ]);
            }

            $this->dispatch('close-modal-product-modal');
            $this->reset([
                'editingProductId',
                'category_id',
                'fabric_spec_id',
                'name',
                'slug',
                'description',
                'material',
                'gsm',
                'fit',
                'care_instructions',
                'sort_order',
                'status',
                'featured_image',
                'back_image',
                'side_image',
                'featured_image_file',
                'back_image_file',
                'side_image_file',
                'variant_image_files',
                'variant_back_image_files',
                'variant_side_image_files',
                'variants',
                'isEditing',
            ]);
        } catch (ValidationException $e) {
            $this->dispatch('toast', [
                'type' => 'error',
                'title' => 'Gagal Menyimpan',
                'message' => $e->validator->errors()->first('variants') ?? 'Pastikan seluruh kolom varian valid.',
            ]);
        }
    }

    /**
     * Confirm product deletion.
     */
    public function confirmDelete(int $id): void
    {
        $product = Product::findOrFail($id);
        $this->deletingProductId = $product->id;
        $this->deletingProductName = $product->name;

        $this->dispatch('open-confirmation-delete-product-modal', [
            'title' => 'Konfirmasi Hapus Produk',
            'message' => "Apakah Anda yakin ingin menghapus produk '{$product->name}' beserta seluruh varian SKU-nya? Tindakan ini tidak dapat dibatalkan.",
        ]);
    }

    /**
     * Execute product deletion.
     */
    public function deleteProduct(DeleteProductAction $deleteAction): void
    {
        if (! $this->deletingProductId) {
            return;
        }

        $product = Product::find($this->deletingProductId);
        if (! $product) {
            return;
        }

        $name = $product->name;
        $deleteAction->execute($product);

        $this->dispatch('toast', [
            'type' => 'success',
            'title' => 'Produk Dihapus',
            'message' => "Produk '{$name}' telah dihapus dari katalog.",
        ]);

        $this->reset(['deletingProductId', 'deletingProductName']);
        $this->dispatch('close-confirmation-delete-product-modal');
    }

    public function render()
    {
        $categories = Category::active()->orderBy('name')->get();
        $fabricSpecs = FabricSpecification::where('is_active', true)->orderBy('name')->get();

        $query = Product::with(['category', 'variants', 'fabricSpecification'])
            ->when($this->search, function ($q) {
                $term = '%'.$this->search.'%';
                $q->where(function ($sub) use ($term) {
                    $sub->where('name', 'like', $term)
                        ->orWhere('slug', 'like', $term)
                        ->orWhereHas('variants', fn ($v) => $v->where('sku', 'like', $term));
                });
            })
            ->when($this->categoryFilter !== 'all', fn ($q) => $q->where('category_id', $this->categoryFilter))
            ->when($this->statusFilter !== 'all', fn ($q) => $q->where('status', $this->statusFilter))
            ->orderByRaw('CASE WHEN sort_order > 0 THEN sort_order ELSE 999999 END ASC')
            ->latest('id');

        $products = $query->paginate(15);
        $totalCount = Product::count();

        return view('livewire.catalog.product-index', [
            'products' => $products,
            'categories' => $categories,
            'fabricSpecs' => $fabricSpecs,
            'totalCount' => $totalCount,
        ]);
    }
}
