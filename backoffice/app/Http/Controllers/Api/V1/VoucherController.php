<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Marketing\ValidateVoucherAction;
use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\MembershipTier;
use App\Models\Voucher;
use App\Models\VoucherUsage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class VoucherController extends Controller
{
    /**
     * Validate a promo / voucher code for checkout.
     */
    public function validateCode(Request $request, ValidateVoucherAction $validateVoucher): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:50'],
            'subtotal' => ['required', 'integer', 'min:0'],
            'shipping_cost' => ['nullable', 'integer', 'min:0'],
            'email' => ['nullable', 'string', 'max:150'],
            'phone' => ['nullable', 'string', 'max:50'],
        ]);

        $subtotal = (int) $validated['subtotal'];
        $shippingCost = (int) ($validated['shipping_cost'] ?? 0);
        $email = $validated['email'] ?? null;
        $phone = $validated['phone'] ?? null;
        $customerId = null;
        $authHeader = $request->header('Authorization');
        if ($authHeader && str_starts_with($authHeader, 'Bearer ')) {
            $token = trim(substr($authHeader, 7));
            if (! empty($token)) {
                $customerId = \App\Models\Customer::where('remember_token', $token)
                    ->where('is_active', true)
                    ->value('id');
            }
        }

        $result = $validateVoucher->execute(
            $validated['code'],
            $subtotal,
            $shippingCost,
            $email,
            $phone,
            $customerId
        );

        return response()->json([
            'success' => $result['valid'],
            'message' => $result['message'],
            'data' => $result['valid'] ? [
                'discount_amount' => $result['discount_amount'],
                'voucher' => $result['voucher'],
            ] : null,
        ], $result['valid'] ? 200 : 422);
    }

    /**
     * Get list of active and public vouchers for customer discovery with optional member eligibility metadata.
     */
    public function publicList(Request $request): JsonResponse
    {
        $customer = $this->resolveOptionalCustomer($request);

        $vouchers = Voucher::active()
            ->public()
            ->valid()
            ->orderBy('min_order_amount', 'asc')
            ->get();

        $tierMap = MembershipTier::active()
            ->whereNotNull('voucher_id')
            ->get()
            ->keyBy('voucher_id');

        $usageCounts = $customer
            ? VoucherUsage::where('customer_id', $customer->id)
                ->selectRaw('voucher_id, COUNT(*) as total')
                ->groupBy('voucher_id')
                ->pluck('total', 'voucher_id')
            : collect();

        $data = $vouchers->map(function (Voucher $v) use ($customer, $tierMap, $usageCounts) {
            /** @var MembershipTier|null $tier */
            $tier = $tierMap->get($v->id);
            $usedByCustomer = (int) ($usageCounts->get($v->id) ?? 0);
            $eligible = true;
            $ineligibleReason = null;

            if (! $v->allow_guest && ! $customer) {
                $eligible = false;
                $ineligibleReason = 'Khusus member terdaftar. Masuk untuk menggunakan kode ini.';
            } elseif ($tier) {
                if (! $customer) {
                    $eligible = false;
                    $ineligibleReason = "Khusus member tingkat {$tier->name}. Silakan masuk ke akun Anda.";
                } elseif ($customer->total_spend_amount < $tier->min_spend) {
                    $minSpendFormatted = 'Rp '.number_format($tier->min_spend, 0, ',', '.');
                    $eligible = false;
                    $ineligibleReason = "Khusus member {$tier->name} (Min. akumulasi belanja {$minSpendFormatted}).";
                }
            }

            if ($eligible && $customer && $v->usage_limit_per_user > 0 && $usedByCustomer >= $v->usage_limit_per_user) {
                $eligible = false;
                $ineligibleReason = 'Kuota pemakaian voucher untuk akun Anda sudah tercapai.';
            }

            return [
                'id' => $v->id,
                'code' => $v->code,
                'title' => $v->name,
                'name' => $v->name,
                'description' => $v->description,
                'type' => $v->type->value,
                'amount' => $v->amount,
                'discount' => $v->amount,
                'formatted_discount' => $v->formattedDiscount(),
                'min_spend' => $v->min_order_amount,
                'minSpend' => $v->min_order_amount,
                'max_discount' => $v->max_discount_amount,
                'usage_limit_per_user' => $v->usage_limit_per_user,
                'allow_guest' => (bool) $v->allow_guest,
                'is_member_only' => ! $v->allow_guest || $tier !== null,
                'required_tier_name' => $tier?->name,
                'required_min_spend' => $tier?->min_spend ?? 0,
                'eligible' => $eligible,
                'ineligible_reason' => $ineligibleReason,
                'used_by_customer' => $usedByCustomer,
                'valid_until' => $v->valid_until?->toIso8601String(),
            ];
        });

        return response()->json([
            'success' => true,
            'data' => $data,
        ]);
    }

    protected function resolveOptionalCustomer(Request $request): ?Customer
    {
        $sessionCustomer = Auth::guard('customer')->user();
        if ($sessionCustomer instanceof Customer && $sessionCustomer->is_active) {
            return $sessionCustomer;
        }

        $header = $request->header('Authorization');
        if ($header && str_starts_with($header, 'Bearer ')) {
            $token = trim(substr($header, 7));
            if ($token !== '') {
                return Customer::where('remember_token', $token)
                    ->where('is_active', true)
                    ->first();
            }
        }

        return null;
    }
}
