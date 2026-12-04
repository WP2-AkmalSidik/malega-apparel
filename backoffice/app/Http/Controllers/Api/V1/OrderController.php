<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Orders\CreateOrderAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\V1\StorefrontCheckoutRequest;
use App\Http\Resources\V1\OrderResource;
use App\Models\Order;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    /**
     * Storefront Checkout endpoint (Server-Authoritative ADR-004 & ADR-006).
     */
    public function checkout(
        StorefrontCheckoutRequest $request,
        CreateOrderAction $createOrder,
        \App\Actions\Payment\ProcessDuitkuPaymentAction $processPayment
    ): JsonResponse {
        try {
            $data = $request->validated();
            $data['source'] = 'storefront';
            $data['address'] = $data['shipping_address'];
            $paymentMethod = strtoupper((string) $request->input('payment_method', 'VC'));
            $returnUrl = $data['return_url'] ?? null;
            unset($data['shipping_address'], $data['return_url']);

            // Resolve authenticated customer if Bearer token is present
            $authHeader = $request->header('Authorization');
            if ($authHeader && str_starts_with($authHeader, 'Bearer ')) {
                $token = trim(substr($authHeader, 7));
                if (! empty($token)) {
                    $authCustomer = \App\Models\Customer::where('remember_token', $token)
                        ->where('is_active', true)
                        ->first();
                    if ($authCustomer) {
                        $data['authenticated_customer_id'] = $authCustomer->id;
                    }
                }
            }

            $order = $createOrder->execute($data);

            if ($paymentMethod === 'COD') {
                \App\Models\Payment::updateOrCreate(
                    ['merchant_order_id' => $order->order_number],
                    [
                        'order_id' => $order->id,
                        'payment_gateway' => 'cod',
                        'reference' => 'COD-'.$order->order_number,
                        'payment_method' => 'COD',
                        'payment_method_name' => 'Cash on Delivery (COD)',
                        'amount' => (int) $order->grand_total,
                        'admin_fee' => 0,
                        'net_amount' => (int) $order->grand_total,
                        'status' => 'pending',
                        'expires_at' => now()->addDays(7),
                    ]
                );
                $order->order_status = \App\Enums\OrderStatus::Processing;
                $order->save();
                $paymentResult = [
                    'payment_url' => null,
                    'reference' => 'COD-'.$order->order_number,
                    'va_number' => null,
                    'qr_string' => null,
                ];
            } else {
                // Auto-generate Duitku invoice for instant payment redirection
                $paymentResult = $processPayment->execute($order, $paymentMethod, $returnUrl);
            }
            $order->refresh();
            $order->load(['customer', 'items', 'address', 'payment', 'shipment']);

            return response()->json([
                'success' => true,
                'message' => "Pesanan #{$order->order_number} berhasil dibuat. Silakan lakukan pembayaran.",
                'data' => new OrderResource($order),
                'payment' => [
                    'payment_url' => $paymentResult['payment_url'],
                    'reference' => $paymentResult['reference'],
                    'va_number' => $paymentResult['va_number'],
                    'qr_string' => $paymentResult['qr_string'],
                ],
            ], 201);
        } catch (ValidationException $e) {
            return response()->json([
                'success' => false,
                'message' => $e->validator->errors()->first() ?? 'Gagal membuat pesanan.',
                'errors' => $e->validator->errors(),
            ], 422);
        }
    }

    /**
     * Public Order Tracking endpoint by canonical order number or AWB/Resi ID.
     */
    public function track(string $orderNumber, \App\Actions\Logistics\SyncBiteshipTrackingAction $syncAction): JsonResponse
    {
        $term = trim($orderNumber);

        // 1. Search by canonical order number
        $order = Order::with(['customer', 'items', 'address', 'shipment', 'payment'])
            ->where('order_number', $term)
            ->first();

        // 2. Search by waybill_id (AWB Resi)
        if (! $order) {
            $shipment = \App\Models\Shipment::where('waybill_id', $term)->first();
            if ($shipment) {
                $order = $shipment->order()->with(['customer', 'items', 'address', 'shipment', 'payment'])->first();
            }
        }

        // 3. Search by address tracking_number
        if (! $order) {
            $order = Order::with(['customer', 'items', 'address', 'shipment', 'payment'])
                ->whereHas('address', fn ($a) => $a->where('tracking_number', $term))
                ->first();
        }

        if (! $order) {
            return response()->json([
                'success' => false,
                'message' => 'Pesanan atau nomor resi tidak ditemukan di sistem Malega Apparel.',
            ], 404);
        }

        // Auto-sync real-time tracking if shipment exists
        if ($order->shipment) {
            $syncAction->execute($order);
            $order->refresh();
            $order->load(['customer', 'items', 'address', 'shipment', 'payment']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Informasi status pesanan berhasil ditemukan.',
            'data' => new OrderResource($order),
        ]);
    }
}
