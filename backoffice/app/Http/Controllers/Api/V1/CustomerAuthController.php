<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Auth\AuthenticateGoogleCustomerAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\V1\GoogleAuthRequest;
use App\Models\Customer;
use App\Models\Order;
use App\Services\Auth\GoogleIdentityVerifierInterface;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

class CustomerAuthController extends Controller
{
    /**
     * Public auth configuration for storefronts (exposes only public OAuth client ID).
     */
    public function authConfig(): JsonResponse
    {
        $googleClientId = trim((string) config('services.google.client_id'));

        return response()->json([
            'success' => true,
            'data' => [
                'google_enabled' => $googleClientId !== '',
                'google_client_id' => $googleClientId !== '' ? $googleClientId : null,
            ],
        ]);
    }

    /**
     * Customer registration on Storefront.
     */
    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:150',
            'email' => 'required|email|max:150',
            'phone' => 'required|string|max:25',
            'password' => 'required|string|min:6',
            'marketing_opt_in' => 'nullable|boolean',
        ]);

        $normalizedEmail = strtolower(trim($validated['email']));
        $normalizedPhone = trim($validated['phone']);

        $existing = Customer::whereRaw('LOWER(email) = ?', [$normalizedEmail])->first();

        if ($existing) {
            return response()->json([
                'success' => false,
                'message' => 'Email ini sudah terdaftar dalam sistem. Silakan login ke akun Anda atau gunakan email lain.',
            ], 422);
        }

        $customer = Customer::create([
            'name' => trim($validated['name']),
            'email' => $normalizedEmail,
            'phone' => $normalizedPhone,
            'password' => $validated['password'],
            'marketing_opt_in' => $validated['marketing_opt_in'] ?? true,
            'membership_tier' => 'Silver',
            'is_active' => true,
            'last_login_at' => now(),
        ]);

        $token = 'mlg_cust_'.Str::random(40);
        $customer->remember_token = $token;
        $customer->saveQuietly();

        return response()->json([
            'success' => true,
            'message' => 'Pendaftaran akun anggota Malega Apparel berhasil.',
            'data' => [
                'token' => $token,
                'customer' => $this->formatCustomerPayload($customer->fresh()),
            ],
        ], 201);
    }

    /**
     * Customer login on Storefront.
     */
    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email_or_phone' => 'required|string',
            'password' => 'required|string',
        ]);

        $query = trim($validated['email_or_phone']);
        $normalizedEmail = strtolower($query);
        $customer = Customer::whereRaw('LOWER(email) = ?', [$normalizedEmail])
            ->orWhere('phone', $query)
            ->first();

        if (! $customer || ! $customer->password || ! Hash::check($validated['password'], $customer->password)) {
            return response()->json([
                'success' => false,
                'message' => 'Email/Nomor WhatsApp atau kata sandi tidak cocok.',
            ], 401);
        }

        if (! $customer->is_active) {
            return response()->json([
                'success' => false,
                'message' => 'Akun dinonaktifkan. Silakan hubungi Customer Service.',
            ], 403);
        }

        $token = 'mlg_cust_'.Str::random(40);
        $customer->last_login_at = now();
        $customer->remember_token = $token;
        $customer->saveQuietly();

        $this->syncCustomerOrdersAndTier($customer);

        return response()->json([
            'success' => true,
            'message' => 'Selamat datang kembali di Malega Apparel, '.$customer->name.'!',
            'data' => [
                'token' => $token,
                'customer' => $this->formatCustomerPayload($customer->fresh()),
            ],
        ]);
    }

    /**
     * Get current authenticated customer details.
     */
    public function me(Request $request): JsonResponse
    {
        $customer = $this->resolveCustomerFromToken($request);

        if (! $customer) {
            return response()->json([
                'success' => false,
                'message' => 'Sesi tidak valid atau telah berakhir.',
            ], 401);
        }

        $this->syncCustomerOrdersAndTier($customer);

        return response()->json([
            'success' => true,
            'data' => $this->formatCustomerPayload($customer->fresh()),
        ]);
    }

    /**
     * Update customer profile, marketing preference, or bulk saved addresses.
     */
    public function updateProfile(Request $request): JsonResponse
    {
        $customer = $this->resolveCustomerFromToken($request);

        if (! $customer) {
            return response()->json([
                'success' => false,
                'message' => 'Sesi tidak valid.',
            ], 401);
        }

        $validated = $request->validate([
            'name' => 'nullable|string|max:150',
            'phone' => 'nullable|string|max:25',
            'marketing_opt_in' => 'nullable|boolean',
            'saved_addresses' => 'nullable|array|max:20',
            'saved_addresses.*.id' => 'nullable|string|max:64',
            'saved_addresses.*.label' => 'nullable|string|max:40',
            'saved_addresses.*.recipient_name' => 'nullable|string|max:150',
            'saved_addresses.*.name' => 'nullable|string|max:150',
            'saved_addresses.*.phone' => 'nullable|string|max:25',
            'saved_addresses.*.province' => 'nullable|string|max:100',
            'saved_addresses.*.city' => 'nullable|string|max:100',
            'saved_addresses.*.district' => 'nullable|string|max:100',
            'saved_addresses.*.sub_district' => 'nullable|string|max:100',
            'saved_addresses.*.postal_code' => 'nullable|string|max:15',
            'saved_addresses.*.postalCode' => 'nullable|string|max:15',
            'saved_addresses.*.area_id' => 'nullable|string|max:120',
            'saved_addresses.*.areaId' => 'nullable|string|max:120',
            'saved_addresses.*.street_address' => 'nullable|string|max:500',
            'saved_addresses.*.street' => 'nullable|string|max:500',
            'saved_addresses.*.courier_note' => 'nullable|string|max:255',
            'saved_addresses.*.is_default' => 'nullable|boolean',
            'saved_addresses.*.isDefault' => 'nullable|boolean',
        ]);

        $normalizedAddresses = isset($validated['saved_addresses'])
            ? $this->normalizeAddressCollection($validated['saved_addresses'])
            : $customer->saved_addresses;

        $customer->update([
            'name' => isset($validated['name']) ? trim($validated['name']) : $customer->name,
            'phone' => isset($validated['phone']) ? trim($validated['phone']) : $customer->phone,
            'marketing_opt_in' => isset($validated['marketing_opt_in']) ? (bool) $validated['marketing_opt_in'] : $customer->marketing_opt_in,
            'saved_addresses' => $normalizedAddresses,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Profil dan preferensi berhasil diperbarui.',
            'data' => $this->formatCustomerPayload($customer->fresh()),
        ]);
    }

    /**
     * Update member account password securely.
     */
    public function updatePassword(Request $request): JsonResponse
    {
        $customer = $this->resolveCustomerFromToken($request);

        if (! $customer) {
            return response()->json([
                'success' => false,
                'message' => 'Sesi tidak valid.',
            ], 401);
        }

        $validated = $request->validate([
            'current_password' => $customer->password ? 'required|string' : 'nullable|string',
            'password' => 'required|string|min:8|confirmed',
        ]);

        if ($customer->password && ! Hash::check($validated['current_password'], $customer->password)) {
            return response()->json([
                'success' => false,
                'message' => 'Kata sandi saat ini tidak sesuai.',
            ], 422);
        }

        $customer->update([
            'password' => $validated['password'],
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Kata sandi akun berhasil diperbarui.',
        ]);
    }

    /**
     * List saved shipping addresses for authenticated member.
     */
    public function addresses(Request $request): JsonResponse
    {
        $customer = $this->resolveCustomerFromToken($request);

        if (! $customer) {
            return response()->json([
                'success' => false,
                'message' => 'Sesi tidak valid.',
            ], 401);
        }

        $addresses = $this->normalizeAddressCollection($customer->saved_addresses ?: []);

        return response()->json([
            'success' => true,
            'data' => $addresses,
        ]);
    }

    /**
     * Add a new saved shipping address for authenticated member.
     */
    public function storeAddress(Request $request): JsonResponse
    {
        $customer = $this->resolveCustomerFromToken($request);

        if (! $customer) {
            return response()->json([
                'success' => false,
                'message' => 'Sesi tidak valid.',
            ], 401);
        }

        $validated = $this->validateSingleAddress($request);
        $addresses = $this->normalizeAddressCollection($customer->saved_addresses ?: []);

        if (count($addresses) >= 20) {
            return response()->json([
                'success' => false,
                'message' => 'Maksimal 20 alamat tersimpan per akun.',
            ], 422);
        }

        $newEntry = $this->normalizeAddressEntry($validated);
        if (empty($addresses)) {
            $newEntry['is_default'] = true;
            $newEntry['isDefault'] = true;
        } elseif ($newEntry['is_default']) {
            $addresses = array_map(function ($addr) {
                $addr['is_default'] = false;
                $addr['isDefault'] = false;
                return $addr;
            }, $addresses);
        }

        $addresses[] = $newEntry;
        $addresses = $this->normalizeAddressCollection($addresses);
        $customer->update(['saved_addresses' => $addresses]);

        return response()->json([
            'success' => true,
            'message' => 'Alamat pengiriman berhasil disimpan.',
            'data' => [
                'address' => $newEntry,
                'saved_addresses' => $addresses,
            ],
        ], 201);
    }

    /**
     * Update an existing saved shipping address.
     */
    public function updateAddress(Request $request, string $addressId): JsonResponse
    {
        $customer = $this->resolveCustomerFromToken($request);

        if (! $customer) {
            return response()->json([
                'success' => false,
                'message' => 'Sesi tidak valid.',
            ], 401);
        }

        $validated = $this->validateSingleAddress($request);
        $addresses = $this->normalizeAddressCollection($customer->saved_addresses ?: []);
        $found = false;
        $updatedEntry = null;

        foreach ($addresses as $idx => $addr) {
            if (($addr['id'] ?? '') === $addressId) {
                $found = true;
                $updatedEntry = $this->normalizeAddressEntry($validated, $addressId);
                $addresses[$idx] = $updatedEntry;
                break;
            }
        }

        if (! $found) {
            return response()->json([
                'success' => false,
                'message' => 'Alamat tersimpan tidak ditemukan.',
            ], 404);
        }

        if ($updatedEntry['is_default']) {
            $addresses = array_map(function ($addr) use ($addressId) {
                $isTarget = ($addr['id'] ?? '') === $addressId;
                $addr['is_default'] = $isTarget;
                $addr['isDefault'] = $isTarget;
                return $addr;
            }, $addresses);
        }

        $addresses = $this->normalizeAddressCollection($addresses);
        $customer->update(['saved_addresses' => $addresses]);

        return response()->json([
            'success' => true,
            'message' => 'Alamat pengiriman berhasil diperbarui.',
            'data' => [
                'address' => $updatedEntry,
                'saved_addresses' => $addresses,
            ],
        ]);
    }

    /**
     * Delete a saved shipping address.
     */
    public function destroyAddress(Request $request, string $addressId): JsonResponse
    {
        $customer = $this->resolveCustomerFromToken($request);

        if (! $customer) {
            return response()->json([
                'success' => false,
                'message' => 'Sesi tidak valid.',
            ], 401);
        }

        $addresses = $this->normalizeAddressCollection($customer->saved_addresses ?: []);
        $filtered = array_values(array_filter(
            $addresses,
            fn ($addr) => ($addr['id'] ?? '') !== $addressId
        ));

        if (count($filtered) === count($addresses)) {
            return response()->json([
                'success' => false,
                'message' => 'Alamat tersimpan tidak ditemukan.',
            ], 404);
        }

        $filtered = $this->normalizeAddressCollection($filtered);
        $customer->update(['saved_addresses' => $filtered]);

        return response()->json([
            'success' => true,
            'message' => 'Alamat berhasil dihapus dari buku alamat.',
            'data' => [
                'saved_addresses' => $filtered,
            ],
        ]);
    }

    /**
     * Mark a saved shipping address as default.
     */
    public function setDefaultAddress(Request $request, string $addressId): JsonResponse
    {
        $customer = $this->resolveCustomerFromToken($request);

        if (! $customer) {
            return response()->json([
                'success' => false,
                'message' => 'Sesi tidak valid.',
            ], 401);
        }

        $addresses = $this->normalizeAddressCollection($customer->saved_addresses ?: []);
        $found = false;

        foreach ($addresses as $idx => $addr) {
            $isTarget = ($addr['id'] ?? '') === $addressId;
            if ($isTarget) {
                $found = true;
            }
            $addresses[$idx]['is_default'] = $isTarget;
            $addresses[$idx]['isDefault'] = $isTarget;
        }

        if (! $found) {
            return response()->json([
                'success' => false,
                'message' => 'Alamat tersimpan tidak ditemukan.',
            ], 404);
        }

        $customer->update(['saved_addresses' => $addresses]);

        return response()->json([
            'success' => true,
            'message' => 'Alamat utama berhasil diperbarui.',
            'data' => [
                'saved_addresses' => $addresses,
            ],
        ]);
    }

    /**
     * Sync customer wishlist.
     */
    public function syncWishlist(Request $request): JsonResponse
    {
        $customer = $this->resolveCustomerFromToken($request);

        if (! $customer) {
            return response()->json([
                'success' => false,
                'message' => 'Sesi tidak valid.',
            ], 401);
        }

        $validated = $request->validate([
            'wishlist' => ['required', 'array', 'max:100'],
            'wishlist.*' => ['string', 'max:100'],
        ]);

        $customer->update([
            'wishlist' => array_values(array_unique($validated['wishlist'])),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Wishlist berhasil disinkronkan.',
            'data' => [
                'wishlist' => $customer->wishlist,
            ],
        ]);
    }

    /**
     * List customer past orders with items & shipment tracking.
     */
    public function orders(Request $request): JsonResponse
    {
        $customer = $this->resolveCustomerFromToken($request);

        if (! $customer) {
            return response()->json([
                'success' => false,
                'message' => 'Sesi tidak valid.',
            ], 401);
        }

        $this->syncCustomerOrdersAndTier($customer);

        $orders = $customer->orders()
            ->with(['items', 'payment', 'shipment', 'address'])
            ->latest()
            ->get();
        $reviewedProductIds = \App\Models\ProductReview::where('customer_id', $customer->id)
            ->pluck('product_id')
            ->toArray();

        return response()->json([
            'success' => true,
            'data' => $orders->map(function ($order) use ($reviewedProductIds) {
                return [
                    'id' => $order->id,
                    'order_number' => $order->order_number,
                    'status' => $order->order_status->value,
                    'status_label' => $order->order_status->label(),
                    'total_amount' => (int) $order->grand_total,
                    'formatted_total' => $order->formatted_grand_total,
                    'created_at' => $order->created_at->format('d M Y, H:i'),
                    'items' => $order->items->map(fn ($item) => [
                        'id' => $item->id,
                        'product_id' => $item->product_id,
                        'product_name' => $item->product_name,
                        'title' => $item->variant_title,
                        'sku' => $item->sku,
                        'price' => (int) $item->unit_price,
                        'quantity' => (int) $item->quantity,
                        'subtotal' => (int) $item->subtotal,
                        'has_reviewed' => in_array($item->product_id, $reviewedProductIds),
                    ]),
                    'shipping' => $order->shipment ? [
                        'courier' => $order->shipment->courier_company ?: $order->shipment->courier_service_name ?: 'Kurir Rekanan',
                        'service' => $order->shipment->courier_service_name,
                        'waybill' => $order->shipment->waybill_id ?: '-',
                        'status' => $order->shipment->status,
                        'status_label' => $order->shipment->status_label,
                        'tracking_url' => $order->shipment->tracking_url ?: url('/track?order='.$order->order_number),
                        'tracking_history' => $order->shipment->tracking_history,
                    ] : null,
                    'address' => $order->address ? [
                        'recipient_name' => $order->address->recipient_name,
                        'phone' => $order->address->phone,
                        'address_line1' => $order->address->address_line1,
                        'address_line2' => $order->address->address_line2,
                        'city' => $order->address->city,
                        'province' => $order->address->province,
                        'postal_code' => $order->address->postal_code,
                        'courier_name' => $order->address->courier_name,
                        'tracking_number' => $order->address->tracking_number,
                    ] : null,
                    'payment' => $order->payment ? [
                        'method' => $order->payment->payment_method,
                        'method_name' => $order->payment->payment_method_name,
                        'status' => $order->payment->status,
                        'payment_url' => $order->payment->payment_url,
                        'reference' => $order->payment->reference,
                        'paid_at' => $order->payment->paid_at?->format('d M Y, H:i'),
                    ] : null,
                ];
            }),
        ]);
    }

    /**
     * Authenticate customer with verified Google ID token.
     */
    public function google(
        GoogleAuthRequest $request,
        GoogleIdentityVerifierInterface $verifier,
        AuthenticateGoogleCustomerAction $action
    ): JsonResponse {
        try {
            $credential = $request->validated('credential');
            $identity = $verifier->verify($credential);
            $result = $action->execute($identity, $request);

            /** @var Customer $customer */
            $customer = $result['customer'];
            $token = $result['token'];

            $this->syncCustomerOrdersAndTier($customer);

            return response()->json([
                'success' => true,
                'message' => 'Selamat datang di Malega Apparel, '.$customer->name.'!',
                'data' => [
                    'token' => $token,
                    'customer' => $this->formatCustomerPayload($customer->fresh()),
                ],
            ]);
        } catch (AuthenticationException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage() ?: 'Autentikasi Google gagal.',
            ], 401);
        } catch (AuthorizationException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage() ?: 'Akses ditolak.',
            ], 403);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
                'errors' => $e->errors(),
            ], 422);
        } catch (Throwable $e) {
            Log::error('Google Auth: Terjadi kesalahan internal saat login Google.', [
                'exception' => get_class($e),
                'message' => $e->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Terjadi kesalahan sistem saat memproses login Google. Silakan coba beberapa saat lagi.',
            ], 500);
        }
    }

    /**
     * Customer logout from Storefront session and token invalidation.
     */
    public function logout(Request $request): JsonResponse
    {
        $customer = $this->resolveCustomerFromToken($request);

        if ($customer) {
            $customer->remember_token = null;
            $customer->saveQuietly();
        }

        Auth::guard('customer')->logout();

        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json([
            'success' => true,
            'message' => 'Anda telah berhasil keluar dari akun Malega Apparel.',
        ]);
    }

    /**
     * Helper to resolve customer from stateful session, Sanctum guard, or Bearer token.
     */
    protected function resolveCustomerFromToken(Request $request): ?Customer
    {
        $customer = null;

        // 1. First-party Laravel Sanctum session auth on customer guard
        $sessionCustomer = Auth::guard('customer')->user();
        if ($sessionCustomer instanceof Customer) {
            $customer = $sessionCustomer;
        }

        // 2. Sanctum guard request user check
        if (! $customer) {
            $sanctumCustomer = $request->user('customer');
            if ($sanctumCustomer instanceof Customer) {
                $customer = $sanctumCustomer;
            }
        }

        // 3. Fallback: Bearer remember_token in Authorization header
        if (! $customer) {
            $header = $request->header('Authorization');
            if ($header && str_starts_with($header, 'Bearer ')) {
                $token = trim(substr($header, 7));
                if (! empty($token)) {
                    $customer = Customer::where('remember_token', $token)->first();
                }
            }
        }

        if (! $customer || ! $customer->is_active) {
            return null;
        }

        return $customer;
    }

    /**
     * Auto-link historical guest orders matching email/phone and recompute spend + tier.
     */
    protected function syncCustomerOrdersAndTier(Customer $customer): void
    {
        if ($customer->email || $customer->phone) {
            Order::where(function ($q) use ($customer) {
                if ($customer->email) {
                    $q->whereHas('customer', fn ($c) => $c->whereRaw('LOWER(email) = ?', [strtolower($customer->email)]));
                }
                if ($customer->phone) {
                    $q->orWhereHas('address', fn ($a) => $a->where('phone', $customer->phone));
                }
            })
            ->where('customer_id', '!=', $customer->id)
            ->update(['customer_id' => $customer->id]);
        }

        $paidOrders = $customer->orders()->whereIn('payment_status', ['paid', 'completed'])->get();
        $realSpend = (int) $paidOrders->sum('grand_total');
        $realCount = $customer->orders()->count();

        if ($realCount > 0 || $realSpend > 0) {
            $effectiveSpend = max((int) $customer->total_spend_amount, $realSpend);
            $effectiveCount = max((int) $customer->total_orders_count, $realCount);

            if ($customer->total_spend_amount !== $effectiveSpend || $customer->total_orders_count !== $effectiveCount) {
                $customer->total_spend_amount = $effectiveSpend;
                $customer->total_orders_count = $effectiveCount;
                $customer->updateMembershipTier();
                $customer->saveQuietly();
            }
        }
    }

    /**
     * Consistent serialized member profile payload.
     *
     * @return array<string, mixed>
     */
    protected function formatCustomerPayload(Customer $customer): array
    {
        return [
            'id' => $customer->id,
            'name' => $customer->name,
            'email' => $customer->email,
            'phone' => $customer->phone,
            'avatar' => $customer->avatar,
            'membership_tier' => $customer->membership_tier,
            'marketing_opt_in' => (bool) $customer->marketing_opt_in,
            'total_orders' => (int) $customer->total_orders_count,
            'total_spend' => (int) $customer->total_spend_amount,
            'formatted_spend' => $customer->formatted_total_spend,
            'has_password' => ! empty($customer->password),
            'wishlist' => $customer->wishlist ?: [],
            'saved_addresses' => $this->normalizeAddressCollection($customer->saved_addresses ?: []),
        ];
    }

    /**
     * Validate request payload for single saved address CRUD.
     *
     * @return array<string, mixed>
     */
    protected function validateSingleAddress(Request $request): array
    {
        return $request->validate([
            'label' => 'nullable|string|max:40',
            'recipient_name' => 'required_without:name|string|max:150',
            'name' => 'required_without:recipient_name|string|max:150',
            'phone' => 'required|string|max:25',
            'province' => 'required|string|max:100',
            'city' => 'required|string|max:100',
            'district' => 'nullable|string|max:100',
            'sub_district' => 'nullable|string|max:100',
            'postal_code' => 'required_without:postalCode|string|max:15',
            'postalCode' => 'required_without:postal_code|string|max:15',
            'area_id' => 'nullable|string|max:120',
            'areaId' => 'nullable|string|max:120',
            'street_address' => 'required_without:street|string|max:500',
            'street' => 'required_without:street_address|string|max:500',
            'courier_note' => 'nullable|string|max:255',
            'is_default' => 'nullable|boolean',
            'isDefault' => 'nullable|boolean',
        ]);
    }

    /**
     * Normalize a single address object while staying backward-compatible with Storefront v1 & v2 keys.
     *
     * @param array<string, mixed> $entry
     * @return array<string, mixed>
     */
    protected function normalizeAddressEntry(array $entry, ?string $fallbackId = null): array
    {
        $recipient = trim((string) ($entry['recipient_name'] ?? $entry['name'] ?? ''));
        $street = trim((string) ($entry['street_address'] ?? $entry['street'] ?? ''));
        $postal = trim((string) ($entry['postal_code'] ?? $entry['postalCode'] ?? ''));
        $areaId = trim((string) ($entry['area_id'] ?? $entry['areaId'] ?? ''));
        $isDefault = (bool) ($entry['is_default'] ?? $entry['isDefault'] ?? false);
        $id = trim((string) ($entry['id'] ?? $fallbackId ?? ''));

        if ($id === '') {
            $id = 'addr_'.Str::random(10);
        }

        return [
            'id' => $id,
            'label' => trim((string) ($entry['label'] ?? 'Rumah')) ?: 'Rumah',
            'recipient_name' => $recipient,
            'name' => $recipient,
            'phone' => trim((string) ($entry['phone'] ?? '')),
            'province' => trim((string) ($entry['province'] ?? '')),
            'city' => trim((string) ($entry['city'] ?? '')),
            'district' => trim((string) ($entry['district'] ?? '')),
            'sub_district' => trim((string) ($entry['sub_district'] ?? '')),
            'postal_code' => $postal,
            'postalCode' => $postal,
            'area_id' => $areaId !== '' ? $areaId : null,
            'areaId' => $areaId !== '' ? $areaId : null,
            'street_address' => $street,
            'street' => $street,
            'courier_note' => isset($entry['courier_note']) ? trim((string) $entry['courier_note']) : '',
            'is_default' => $isDefault,
            'isDefault' => $isDefault,
        ];
    }

    /**
     * Normalize saved address list and guarantee at most one default entry.
     *
     * @param array<int, mixed> $items
     * @return array<int, array<string, mixed>>
     */
    protected function normalizeAddressCollection(array $items): array
    {
        $normalized = [];
        $hasDefault = false;

        foreach ($items as $item) {
            if (! is_array($item)) {
                continue;
            }
            $entry = $this->normalizeAddressEntry($item);
            if ($entry['is_default']) {
                if ($hasDefault) {
                    $entry['is_default'] = false;
                    $entry['isDefault'] = false;
                } else {
                    $hasDefault = true;
                }
            }
            $normalized[] = $entry;
        }

        if (! $hasDefault && count($normalized) > 0) {
            $normalized[0]['is_default'] = true;
            $normalized[0]['isDefault'] = true;
        }

        return $normalized;
    }
}
