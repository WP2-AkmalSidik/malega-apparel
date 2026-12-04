<?php

namespace Tests\Feature\Settings;

use App\Actions\Catalog\CreateCategoryAction;
use App\Actions\Catalog\CreateProductAction;
use App\Actions\Inventory\AddStockInboundAction;
use App\Enums\ProductStatus;
use App\Enums\UserRole;
use App\Livewire\Settings\StoreSettingsIndex;
use App\Models\StoreSetting;
use App\Models\User;
use Database\Seeders\StoreSettingSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Tests\TestCase;

class StoreSettingsTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->seed(StoreSettingSeeder::class);

        $this->admin = User::factory()->create([
            'role' => UserRole::Admin,
            'is_active' => true,
        ]);
    }

    public function test_guest_is_redirected_from_store_settings_page(): void
    {
        $this->get(route('settings.store'))
            ->assertRedirect(route('login'));
    }

    public function test_admin_can_view_and_update_dynamic_checkout_fees(): void
    {
        $this->actingAs($this->admin);

        $this->get(route('settings.store'))
            ->assertOk()
            ->assertSee('Biaya Tambahan')
            ->assertSeeLivewire(StoreSettingsIndex::class);

        Livewire::test(StoreSettingsIndex::class)
            ->set('service_fee', 2500)
            ->set('insurance_enabled', true)
            ->set('insurance_fee', 12000)
            ->set('gift_box_enabled', true)
            ->set('gift_box_fee', 20000)
            ->set('free_shipping_threshold', 600000)
            ->set('default_shipping_fee', 18000)
            ->set('tax_percentage', 11)
            ->set('cod_enabled', true)
            ->set('cod_fee', 5000)
            ->call('save')
            ->assertHasNoErrors();

        $this->getJson(route('api.v1.settings.checkout'))
            ->assertOk()
            ->assertJson([
                'success' => true,
                'data' => [
                    'service_fee' => 2500,
                    'insurance_enabled' => true,
                    'insurance_fee' => 12000,
                    'gift_box_enabled' => true,
                    'gift_box_fee' => 20000,
                    'free_shipping_threshold' => 600000,
                    'default_shipping_fee' => 18000,
                    'tax_percentage' => 11,
                    'cod_enabled' => true,
                    'cod_fee' => 5000,
                ],
            ]);
    }

    public function test_storefront_checkout_enforces_dynamic_fees_from_store_settings(): void
    {
        StoreSetting::updateCheckoutFees([
            'service_fee' => 2000,
            'insurance_enabled' => true,
            'insurance_fee' => 10000,
            'gift_box_enabled' => true,
            'gift_box_fee' => 15000,
            'free_shipping_threshold' => 500000,
            'default_shipping_fee' => 15000,
            'tax_percentage' => 10,
            'cod_enabled' => true,
            'cod_fee' => 3000,
        ]);

        $category = app(CreateCategoryAction::class)->execute([
            'name' => 'Tees',
            'slug' => 'tees-settings-test',
            'is_active' => true,
        ]);

        $product = app(CreateProductAction::class)->execute([
            'category_id' => $category->id,
            'name' => 'Heavyweight Tee Settings Test',
            'slug' => 'heavyweight-tee-settings-test',
            'status' => ProductStatus::Active,
            'variants' => [
                ['sku' => 'MLG-SET-M', 'title' => 'Size M', 'price' => 200000, 'weight_grams' => 250],
            ],
        ]);

        $variant = $product->variants->first();
        app(AddStockInboundAction::class)->execute($variant->inventoryItem, [
            'quantity' => 10,
        ]);

        // Subtotal = 200,000 (below free shipping threshold 500,000)
        // Shipping = 14,000 -> >= 10,000 so kept as 14,000
        // Service fee = 2,000 + COD fee 3,000 = 5,000
        // Insurance = 10,000, Gift Box = 15,000, Tax 10% of 200,000 = 20,000
        // Grand Total = 200,000 + 14,000 + 5,000 + 10,000 + 15,000 + 20,000 = 264,000
        $response = $this->postJson(route('api.v1.orders.checkout'), [
            'customer' => [
                'name' => 'Budi Santoso',
                'email' => 'budi.settings@example.com',
                'phone' => '081299988877',
            ],
            'items' => [
                [
                    'variant_id' => $variant->id,
                    'quantity' => 1,
                ],
            ],
            'shipping_address' => [
                'recipient_name' => 'Budi Santoso',
                'phone' => '081299988877',
                'address_line1' => 'Jl. Sudirman No. 1',
                'city' => 'Jakarta Pusat',
                'province' => 'DKI Jakarta',
                'postal_code' => '10220',
                'courier_name' => 'JNE REG',
            ],
            'shipping_total' => 14000,
            'payment_method' => 'COD',
            'use_insurance' => true,
            'use_gift_box' => true,
            // Attempt client tampering on tax_total/service_fee — must be ignored
            'service_fee' => 0,
            'tax_total' => 0,
        ]);

        $response->assertCreated()
            ->assertJson([
                'success' => true,
                'data' => [
                    'pricing' => [
                        'subtotal' => 200000,
                        'shipping_total' => 14000,
                        'service_fee' => 5000,
                        'insurance_fee' => 10000,
                        'gift_box_fee' => 15000,
                        'tax_total' => 20000,
                        'grand_total' => 264000,
                    ],
                ],
            ]);
    }
}
