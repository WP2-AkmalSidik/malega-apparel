<?php

namespace Tests\Feature\Customer;

use App\Models\Customer;
use App\Models\Order;
use App\Models\User;
use App\Enums\UserRole;
use App\Livewire\Customers\CustomerIndex;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Tests\TestCase;

class CustomerAuthAndCrmTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::factory()->create([
            'role' => UserRole::Admin,
            'is_active' => true,
        ]);
    }

    public function test_customer_can_register_via_storefront_api(): void
    {
        $response = $this->postJson('/api/v1/customers/register', [
            'name' => 'Dimas Bagaskara',
            'email' => 'dimas@example.com',
            'phone' => '081234567890',
            'password' => 'secret123',
            'marketing_opt_in' => true,
        ]);

        $response->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonStructure([
                'data' => [
                    'token',
                    'customer' => ['id', 'name', 'email', 'phone', 'membership_tier'],
                ],
            ]);

        $this->assertDatabaseHas('customers', [
            'email' => 'dimas@example.com',
            'membership_tier' => 'Silver',
            'marketing_opt_in' => true,
        ]);
    }

    public function test_customer_can_login_and_fetch_profile(): void
    {
        $customer = Customer::create([
            'name' => 'Sarah Wijaya',
            'email' => 'sarah@example.com',
            'phone' => '081987654321',
            'password' => 'mypassword123',
            'membership_tier' => 'Gold',
            'total_spend_amount' => 750000,
        ]);

        $loginResponse = $this->postJson('/api/v1/customers/login', [
            'email_or_phone' => 'sarah@example.com',
            'password' => 'mypassword123',
        ]);

        $loginResponse->assertOk()
            ->assertJsonPath('success', true);

        $token = $loginResponse->json('data.token');

        $meResponse = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/v1/customers/me');

        $meResponse->assertOk()
            ->assertJsonPath('data.name', 'Sarah Wijaya')
            ->assertJsonPath('data.membership_tier', 'Gold');
    }

    public function test_customer_can_sync_wishlist(): void
    {
        $customer = Customer::create([
            'name' => 'Rian Pratama',
            'email' => 'rian@example.com',
            'phone' => '081122334455',
            'password' => 'password123',
            'remember_token' => 'test_token_123',
        ]);

        $response = $this->withHeader('Authorization', 'Bearer test_token_123')
            ->postJson('/api/v1/customers/wishlist', [
                'wishlist' => ['mlg-001', 'mlg-006'],
            ]);

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.wishlist', ['mlg-001', 'mlg-006']);

        $this->assertEquals(['mlg-001', 'mlg-006'], $customer->fresh()->wishlist);
    }

    public function test_admin_can_view_and_export_customers_in_backoffice(): void
    {
        Customer::create([
            'name' => 'Budi VIP',
            'email' => 'budi@vip.com',
            'phone' => '081299998888',
            'membership_tier' => 'VIP Platinum',
            'marketing_opt_in' => true,
            'total_spend_amount' => 2000000,
        ]);

        $this->actingAs($this->admin);

        Livewire::test(CustomerIndex::class)
            ->assertSee('Budi VIP')
            ->assertSee('VIP Platinum')
            ->call('exportMarketingCsv')
            ->assertStatus(200);
    }

    public function test_duplicate_email_cannot_re_register_case_insensitively(): void
    {
        Customer::create([
            'name' => 'Existing Member',
            'email' => 'member.existing@example.com',
            'phone' => '081233344455',
            'password' => 'originalpass123',
            'membership_tier' => 'Silver',
        ]);

        $response = $this->postJson('/api/v1/customers/register', [
            'name' => 'Another User',
            'email' => 'Member.Existing@example.com',
            'phone' => '081999988887',
            'password' => 'strongpass123',
        ]);

        $response->assertStatus(422)
            ->assertJsonPath('success', false);
    }

    public function test_member_can_crud_saved_addresses_and_update_password(): void
    {
        $customer = Customer::create([
            'name' => 'Alya Kusuma',
            'email' => 'alya@example.com',
            'phone' => '081355566677',
            'password' => 'oldpassword123',
            'remember_token' => 'tok_alya_123',
        ]);

        // 1. Add first address (auto default)
        $createRes1 = $this->withHeader('Authorization', 'Bearer tok_alya_123')
            ->postJson('/api/v1/customers/addresses', [
                'label' => 'Rumah',
                'recipient_name' => 'Alya Kusuma',
                'phone' => '081355566677',
                'province' => 'DKI Jakarta',
                'city' => 'Jakarta Selatan',
                'district' => 'Kebayoran Baru',
                'sub_district' => 'Senopati',
                'postal_code' => '12190',
                'street_address' => 'Jl. Senopati No. 10',
            ]);

        $createRes1->assertCreated()
            ->assertJsonPath('data.address.is_default', true);
        $addr1Id = $createRes1->json('data.address.id');

        // 2. Add second address & set as default
        $createRes2 = $this->withHeader('Authorization', 'Bearer tok_alya_123')
            ->postJson('/api/v1/customers/addresses', [
                'label' => 'Kantor',
                'recipient_name' => 'Alya Office',
                'phone' => '081355566677',
                'province' => 'DKI Jakarta',
                'city' => 'Jakarta Pusat',
                'district' => 'Tanah Abang',
                'sub_district' => 'Gelora',
                'postal_code' => '10270',
                'street_address' => 'Jl. Sudirman Kav 52',
                'is_default' => true,
            ]);

        $createRes2->assertCreated();
        $addr2Id = $createRes2->json('data.address.id');
        $saved = $customer->fresh()->saved_addresses;
        $this->assertCount(2, $saved);
        $this->assertFalse($saved[0]['is_default']);
        $this->assertTrue($saved[1]['is_default']);

        // 3. Switch default back to addr1 and delete addr2
        $this->withHeader('Authorization', 'Bearer tok_alya_123')
            ->patchJson("/api/v1/customers/addresses/{$addr1Id}/default")
            ->assertOk();

        $this->withHeader('Authorization', 'Bearer tok_alya_123')
            ->deleteJson("/api/v1/customers/addresses/{$addr2Id}")
            ->assertOk();

        $this->assertCount(1, $customer->fresh()->saved_addresses);
        $this->assertTrue($customer->fresh()->saved_addresses[0]['is_default']);

        // 4. Update password
        $this->withHeader('Authorization', 'Bearer tok_alya_123')
            ->putJson('/api/v1/customers/password', [
                'current_password' => 'oldpassword123',
                'password' => 'newpassword456',
                'password_confirmation' => 'newpassword456',
            ])
            ->assertOk()
            ->assertJsonPath('success', true);

        // Login with new password
        $this->postJson('/api/v1/customers/login', [
            'email_or_phone' => 'ALYA@EXAMPLE.COM',
            'password' => 'newpassword456',
        ])->assertOk();
    }

    public function test_public_vouchers_include_member_eligibility_metadata(): void
    {
        $this->seed(\Database\Seeders\VoucherSeeder::class);
        $this->seed(\Database\Seeders\MembershipTierSeeder::class);

        // Guest sees MEMBERONLY20 as ineligible
        $guestRes = $this->getJson('/api/v1/vouchers/public');
        $guestRes->assertOk();
        $memberOnly = collect($guestRes->json('data'))->firstWhere('code', 'MEMBERONLY20');
        $this->assertNotNull($memberOnly);
        $this->assertFalse($memberOnly['eligible']);
        $this->assertTrue($memberOnly['is_member_only']);

        // VIP Platinum member sees MEMBERONLY20 as eligible
        Customer::create([
            'name' => 'Platinum Member',
            'email' => 'plat@example.com',
            'phone' => '081900001111',
            'password' => 'password123',
            'membership_tier' => 'VIP Platinum',
            'total_spend_amount' => 2000000,
            'remember_token' => 'tok_plat_999',
        ]);

        $platRes = $this->withHeader('Authorization', 'Bearer tok_plat_999')
            ->getJson('/api/v1/vouchers/public');
        $platRes->assertOk();
        $platVoucher = collect($platRes->json('data'))->firstWhere('code', 'MEMBERONLY20');
        $this->assertTrue($platVoucher['eligible']);
    }

    public function test_auth_config_endpoint_exposes_google_availability(): void
    {
        config(['services.google.client_id' => 'test-google-client-id.apps.googleusercontent.com']);

        $this->getJson('/api/v1/customers/auth-config')
            ->assertOk()
            ->assertJson([
                'success' => true,
                'data' => [
                    'google_enabled' => true,
                    'google_client_id' => 'test-google-client-id.apps.googleusercontent.com',
                ],
            ]);
    }
}
