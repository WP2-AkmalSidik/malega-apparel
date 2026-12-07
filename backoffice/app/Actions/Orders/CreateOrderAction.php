<?php

namespace App\Actions\Orders;

use App\Actions\Inventory\ReserveStockAction;
use App\Enums\FulfillmentStatus;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Models\Customer;
use App\Models\InventoryItem;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Models\ProductVariant;
use App\Models\StoreSetting;
use Illuminate\Support\Facades\DB;
use App\Actions\Marketing\ValidateVoucherAction;
use Illuminate\Validation\ValidationException;

class CreateOrderAction
{
    public function __construct(
        protected ReserveStockAction $reserveStock,
        protected ValidateVoucherAction $validateVoucher
    ) {}

    /**
     * Create an order with server-authoritative calculations and snapshots.
     *
     * @param array{
     *     customer: array{name: string, email: string, phone: string},
     *     items: array<int, array{variant_id: int, quantity: int}>,
     *     address: array{
     *         recipient_name: string,
     *         phone: string,
     *         address_line1: string,
     *         address_line2?: string|null,
     *         city: string,
     *         province: string,
     *         postal_code: string,
     *         courier_name?: string|null
     *     },
     *     source?: string,
     *     discount_total?: int,
     *     shipping_total?: int,
     *     tax_total?: int,
     *     notes?: string|null,
     *     user_id?: int|null
     * } $data
     *
     * @throws ValidationException
     */
    public function execute(array $data): Order
    {
        if (empty($data['items'])) {
            throw ValidationException::withMessages([
                'items' => 'Pesanan wajib memiliki minimal satu item produk.',
            ]);
        }

        return DB::transaction(function () use ($data) {
            // 1. Resolve customer: use authenticated customer if provided, otherwise find or create
            $authenticatedCustomerId = $data['authenticated_customer_id'] ?? null;
            $customer = null;

            if ($authenticatedCustomerId) {
                $customer = Customer::where('id', $authenticatedCustomerId)
                    ->where('is_active', true)
                    ->first();
            }

            if (! $customer) {
                $customer = Customer::firstOrCreate(
                    ['email' => trim(strtolower($data['customer']['email']))],
                    [
                        'name' => $data['customer']['name'],
                        'phone' => $data['customer']['phone'],
                    ]
                );
            }

            // 2. Generate canonical Order Number (MLG-YYYYMMDD-XXXX)
            $datePrefix = date('Ymd');
            $randomDigits = str_pad((string) random_int(100000, 999999), 6, '0', STR_PAD_LEFT);
            $orderNumber = "MLG-{$datePrefix}-{$randomDigits}";

            while (Order::where('order_number', $orderNumber)->exists()) {
                $randomDigits = str_pad((string) random_int(100000, 999999), 6, '0', STR_PAD_LEFT);
                $orderNumber = "MLG-{$datePrefix}-{$randomDigits}";
            }

            // 3. Server-Authoritative Price Calculation & Variant Verification (ADR-004)
            $source = $data['source'] ?? (isset($data['user_id']) || auth()->check() ? 'manual' : 'storefront');
            $isStorefront = $source === 'storefront';
            $subtotal = 0;
            $itemsToCreate = [];

            foreach ($data['items'] as $itemData) {
                $quantity = max(1, (int) ($itemData['quantity'] ?? 1));
                $variant = null;

                // 1. Resolve by numeric variant_id if provided
                if (! empty($itemData['variant_id']) && is_numeric($itemData['variant_id'])) {
                    $variant = ProductVariant::with(['product', 'inventoryItem'])->find((int) $itemData['variant_id']);
                }

                // 2. Resolve by SKU if not found
                if (! $variant && ! empty($itemData['sku'])) {
                    $variant = ProductVariant::with(['product', 'inventoryItem'])->where('sku', trim($itemData['sku']))->first();
                }

                // 3. Fallback to first available active variant
                if (! $variant) {
                    $variant = ProductVariant::with(['product', 'inventoryItem'])->where('is_active', true)->first();
                }

                if (! $variant) {
                    throw ValidationException::withMessages([
                        'items' => 'Varian produk tidak ditemukan di sistem katalog.',
                    ]);
                }

                // Enforce server-authoritative price for storefront checkouts to prevent client-side price tampering
                $unitPrice = ($isStorefront || ! isset($itemData['unit_price']) || (int) $itemData['unit_price'] <= 0)
                    ? (int) $variant->price
                    : (int) $itemData['unit_price'];

                $lineSubtotal = $unitPrice * $quantity;
                $subtotal += $lineSubtotal;

                $itemsToCreate[] = [
                    'variant' => $variant,
                    'product_name' => $itemData['product_name'] ?? $variant->product?->name ?? 'Malega Apparel',
                    'variant_title' => $itemData['variant_title'] ?? $variant->title,
                    'sku' => $itemData['sku'] ?? $variant->sku,
                    'quantity' => $quantity,
                    'unit_price' => $unitPrice,
                    'subtotal' => $lineSubtotal,
                ];
            }

            $hasSettings = StoreSetting::where('group', 'checkout')->exists();
            $fees = StoreSetting::checkoutFees(false);

            $shippingTotal = max(0, (int) ($data['shipping_total'] ?? 0));
            $serviceFee = max(0, (int) ($data['service_fee'] ?? 0));
            $insuranceFee = 0;
            $giftBoxFee = 0;
            $taxTotal = max(0, (int) ($data['tax_total'] ?? 0));

            // Server-Authoritative Voucher Validation & Calculation
            $appliedVoucherModels = [];
            $computedDiscount = 0;

            $voucherCodes = [];
            if (! empty($data['voucher_code'])) {
                $voucherCodes[] = $data['voucher_code'];
            }
            if (! empty($data['voucher_codes']) && is_array($data['voucher_codes'])) {
                $voucherCodes = array_merge($voucherCodes, $data['voucher_codes']);
            }

            // Only consider customer as an authenticated member if verified via bearer token or session
            $authenticatedCustomerId = $data['authenticated_customer_id'] ?? $data['user_id'] ?? null;
            if (! $authenticatedCustomerId && ! $isStorefront) {
                $authenticatedCustomerId = $customer->id;
            }

            foreach (array_unique($voucherCodes) as $vCode) {
                $vRes = $this->validateVoucher->execute(
                    (string) $vCode,
                    $subtotal,
                    $shippingTotal,
                    $customer->email,
                    $customer->phone,
                    $authenticatedCustomerId
                );

                if ($vRes['valid'] && $vRes['voucher']) {
                    $voucherModel = \App\Models\Voucher::find($vRes['voucher']['id']);
                    if ($voucherModel) {
                        $appliedVoucherModels[] = [
                            'voucher' => $voucherModel,
                            'discount' => $vRes['discount_amount'],
                        ];
                        $computedDiscount += $vRes['discount_amount'];
                    }
                }
            }

            // Storefront checkouts must strictly use validated voucher discounts
            $discountTotal = $isStorefront
                ? $computedDiscount
                : (($computedDiscount > 0) ? $computedDiscount : max(0, (int) ($data['discount_total'] ?? 0)));

            $afterDiscount = max(0, $subtotal - $discountTotal);

            if ($isStorefront) {
                if ($hasSettings) {
                    $freeThreshold = (int) ($fees['free_shipping_threshold'] ?? 0);
                    $isFreeShippingEligible = $freeThreshold > 0 && $afterDiscount >= $freeThreshold;
                    if (! $isFreeShippingEligible && $shippingTotal < 10000) {
                        $shippingTotal = max(10000, (int) ($fees['default_shipping_fee'] ?? 15000));
                    }

                    $baseServiceFee = (int) ($fees['service_fee'] ?? 0);
                    $codFee = (strtoupper((string) ($data['payment_method'] ?? '')) === 'COD' && ! empty($fees['cod_enabled']))
                        ? (int) ($fees['cod_fee'] ?? 0)
                        : 0;
                    $serviceFee = $baseServiceFee + $codFee;

                    $insuranceFee = (! empty($data['use_insurance']) && ! empty($fees['insurance_enabled']))
                        ? (int) ($fees['insurance_fee'] ?? 0)
                        : 0;
                    $giftBoxFee = (! empty($data['use_gift_box']) && ! empty($fees['gift_box_enabled']))
                        ? (int) ($fees['gift_box_fee'] ?? 0)
                        : 0;

                    $taxPct = (int) ($fees['tax_percentage'] ?? 0);
                    $taxTotal = $taxPct > 0
                        ? (int) round(($afterDiscount * $taxPct) / 100)
                        : 0;
                } elseif ($shippingTotal < 10000) {
                    $shippingTotal = 15000;
                }
            }

            $grandTotal = max(0, $afterDiscount + $shippingTotal + $serviceFee + $insuranceFee + $giftBoxFee + $taxTotal);

            // 4. Create Order Record
            $order = Order::create([
                'order_number' => $orderNumber,
                'customer_id' => $customer->id,
                'source' => $source,
                'order_status' => OrderStatus::Pending,
                'payment_status' => PaymentStatus::Unpaid,
                'fulfillment_status' => FulfillmentStatus::Unfulfilled,
                'subtotal' => $subtotal,
                'discount_total' => $discountTotal,
                'shipping_total' => $shippingTotal,
                'service_fee' => $serviceFee,
                'insurance_fee' => $insuranceFee,
                'gift_box_fee' => $giftBoxFee,
                'tax_total' => $taxTotal,
                'grand_total' => $grandTotal,
                'notes' => $data['notes'] ?? null,
            ]);

            // Record Voucher Usages
            foreach ($appliedVoucherModels as $vUsage) {
                \App\Models\VoucherUsage::create([
                    'voucher_id' => $vUsage['voucher']->id,
                    'order_id' => $order->id,
                    'customer_id' => $customer->id,
                    'customer_email' => $customer->email,
                    'customer_phone' => $customer->phone,
                    'discount_amount' => $vUsage['discount'],
                ]);
                $vUsage['voucher']->increment('used_count');
            }

            // 5. Create Snapshot Line Items (ADR-006) & Reserve Inventory Stock (ADR-001)
            foreach ($itemsToCreate as $item) {
                /** @var ProductVariant $variant */
                $variant = $item['variant'];

                $order->items()->create([
                    'product_id' => $variant->product_id,
                    'variant_id' => $variant->id,
                    'product_name' => $item['product_name'],   // Snapshot
                    'variant_title' => $item['variant_title'], // Snapshot
                    'sku' => $item['sku'],                     // Snapshot
                    'unit_price' => $item['unit_price'],       // Snapshot
                    'quantity' => $item['quantity'],
                    'subtotal' => $item['subtotal'],
                ]);

                // Atomically reserve inventory stock
                $inventoryItem = $variant->inventoryItem ?? InventoryItem::firstOrCreate(
                    ['variant_id' => $variant->id],
                    ['on_hand' => 0, 'reserved' => 0, 'low_stock_threshold' => 5]
                );

                $this->reserveStock->execute($inventoryItem, [
                    'quantity' => $item['quantity'],
                    'order_id' => $order->id,
                    'reference_note' => "Reservasi pesanan {$order->order_number}",
                    'user_id' => $data['user_id'] ?? auth()->id(),
                ]);
            }

            // 6. Create Shipping Address
            $addr = $data['address'] ?? $data['shipping_address'] ?? [];
            $order->address()->create([
                'recipient_name' => $addr['recipient_name'] ?? $customer->name,
                'phone' => $addr['phone'] ?? $customer->phone,
                'address_line1' => $addr['address_line1'] ?? '-',
                'address_line2' => $addr['address_line2'] ?? null,
                'city' => $addr['city'] ?? '-',
                'province' => $addr['province'] ?? '-',
                'postal_code' => $addr['postal_code'] ?? '-',
                'area_id' => $addr['area_id'] ?? null,
                'courier_name' => $addr['courier_name'] ?? null,
                'tracking_number' => null,
            ]);

            // 7. Record Initial Status History
            OrderStatusHistory::create([
                'order_id' => $order->id,
                'user_id' => $data['user_id'] ?? auth()->id(),
                'from_status' => 'none',
                'to_status' => OrderStatus::Pending->value,
                'notes' => 'Pesanan berhasil dibuat di sistem Backoffice',
            ]);

            // 8. Increment Customer order count
            $customer->increment('total_orders_count');

            return $order->fresh(['customer', 'items', 'address', 'statusHistories']);
        });
    }
}
