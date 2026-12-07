<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\ProductVariant;
use App\Models\StoreSetting;
use App\Services\Logistics\BiteshipService;
use Exception;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

class ShippingController extends Controller
{
    /**
     * Search Indonesian administrative areas (Kecamatan, Kelurahan, Kota, Kode Pos) via Biteship.
     */
    public function areas(Request $request, BiteshipService $biteshipService): JsonResponse
    {
        $validated = $request->validate([
            'q' => ['required', 'string', 'min:2', 'max:100'],
        ]);

        $query = trim((string) $validated['q']);
        $hasApiKey = ! empty(config('biteship.api_key'));

        if (! $hasApiKey && ! app()->runningUnitTests()) {
            return response()->json([
                'success' => true,
                'source' => 'unavailable',
                'data' => [],
            ]);
        }

        $cacheKey = 'biteship_areas_'.md5(strtolower($query));
        $areas = app()->runningUnitTests()
            ? $biteshipService->searchAreas($query)
            : Cache::remember($cacheKey, now()->addMinutes(15), fn () => $biteshipService->searchAreas($query));

        $mapped = collect($areas)
            ->take(12)
            ->map(function (array $area) {
                $postalCode = preg_replace('/\D/', '', (string) ($area['postal_code'] ?? ''));

                return [
                    'area_id' => (string) ($area['id'] ?? ''),
                    'name' => (string) ($area['name'] ?? ''),
                    'province' => (string) ($area['administrative_division_level_1_name'] ?? ''),
                    'city' => (string) ($area['administrative_division_level_2_name'] ?? ''),
                    'district' => (string) ($area['administrative_division_level_3_name'] ?? ''),
                    'sub_district' => (string) ($area['administrative_division_level_4_name'] ?? ''),
                    'postal_code' => $postalCode,
                ];
            })
            ->filter(fn (array $item) => $item['area_id'] !== '' && $item['postal_code'] !== '')
            ->values();

        return response()->json([
            'success' => true,
            'source' => $mapped->isNotEmpty() ? 'biteship_live' : 'unavailable',
            'data' => $mapped,
        ]);
    }

    /**
     * Get available shipping couriers and dynamic live rates from Biteship.
     */
    public function rates(Request $request, BiteshipService $biteshipService): JsonResponse
    {
        $validated = $request->validate([
            'destination_area_id' => ['nullable', 'string', 'max:120'],
            'destination_postal_code' => ['nullable', 'string', 'max:20'],
            'destination_city' => ['nullable', 'string', 'max:100'],
            'destination_province' => ['nullable', 'string', 'max:100'],
            'subtotal' => ['nullable', 'integer', 'min:0'],
            'couriers' => ['nullable', 'string'],
            'items' => ['nullable', 'array'],
            'items.*.variant_id' => ['nullable', 'integer'],
            'items.*.sku' => ['nullable', 'string', 'max:100'],
            'items.*.weight' => ['nullable', 'integer', 'min:50'],
            'items.*.quantity' => ['nullable', 'integer', 'min:1'],
        ]);

        $originAreaId = trim((string) config('biteship.origin.area_id', ''));
        $originPostalCode = (int) config('biteship.origin.postal_code', 12430);
        $destAreaId = trim((string) ($validated['destination_area_id'] ?? ''));
        $destPostalCode = ! empty($validated['destination_postal_code'])
            ? (int) preg_replace('/\D/', '', $validated['destination_postal_code'])
            : 12730;

        if ($destPostalCode <= 0) {
            $destPostalCode = 12730;
        }

        // Batch resolve authoritative catalog weights & values when variant_id/sku is present
        $rawItems = is_array($validated['items'] ?? null) ? $validated['items'] : [];
        $variantIds = collect($rawItems)->pluck('variant_id')->filter()->unique()->all();
        $skus = collect($rawItems)->pluck('sku')->filter()->unique()->all();

        $variantsById = ! empty($variantIds)
            ? ProductVariant::with('product')->whereIn('id', $variantIds)->get()->keyBy('id')
            : collect();
        $variantsBySku = ! empty($skus)
            ? ProductVariant::with('product')->whereIn('sku', $skus)->get()->keyBy('sku')
            : collect();

        $totalWeight = 0;
        $computedSubtotal = 0;
        $itemsPayload = [];

        foreach ($rawItems as $item) {
            $qty = max(1, (int) ($item['quantity'] ?? 1));
            $variant = null;
            if (! empty($item['variant_id'])) {
                $variant = $variantsById->get((int) $item['variant_id']);
            }
            if (! $variant && ! empty($item['sku'])) {
                $variant = $variantsBySku->get(trim((string) $item['sku']));
            }

            $weight = $variant && (int) $variant->weight_grams > 0
                ? (int) $variant->weight_grams
                : max(200, (int) ($item['weight'] ?? 350));
            $unitValue = $variant && (int) $variant->price > 0
                ? (int) $variant->price
                : 150000;

            $totalWeight += ($weight * $qty);
            $computedSubtotal += ($unitValue * $qty);

            $itemsPayload[] = [
                'name' => $variant?->product?->name ?? 'Malega Apparel Piece',
                'description' => $variant?->title ?? 'Luxury Apparel',
                'value' => $unitValue,
                'length' => 30,
                'width' => 25,
                'height' => 2,
                'weight' => $weight,
                'quantity' => $qty,
            ];
        }

        if (empty($itemsPayload)) {
            $totalWeight = 350;
            $itemsPayload[] = [
                'name' => 'Malega Apparel Package',
                'description' => 'Apparel Package',
                'value' => 189000,
                'length' => 30,
                'width' => 25,
                'height' => 3,
                'weight' => 350,
                'quantity' => 1,
            ];
        }

        $checkoutSettings = StoreSetting::checkoutFees(true);
        $freeThreshold = (int) ($checkoutSettings['free_shipping_threshold'] ?? 0);
        $effectiveSubtotal = isset($validated['subtotal'])
            ? (int) $validated['subtotal']
            : $computedSubtotal;
        $isFreeShippingEligible = $freeThreshold > 0 && $effectiveSubtotal >= $freeThreshold;

        $courierList = $validated['couriers'] ?? 'jne,sicepat,jnt,anteraja,gojek,grab';
        $isInstantEligible = $this->isInstantDeliveryEligible(
            $destPostalCode,
            $validated['destination_city'] ?? null,
            $validated['destination_province'] ?? null,
        );

        $biteshipPayload = [
            'couriers' => $courierList,
            'items' => $itemsPayload,
        ];
        if ($originAreaId !== '' && $destAreaId !== '') {
            $biteshipPayload['origin_area_id'] = $originAreaId;
            $biteshipPayload['destination_area_id'] = $destAreaId;
        } else {
            $biteshipPayload['origin_postal_code'] = $originPostalCode;
            $biteshipPayload['destination_postal_code'] = $destPostalCode;
            if ($destAreaId !== '') {
                $biteshipPayload['destination_area_id'] = $destAreaId;
            }
        }

        $shouldCallBiteship = ! empty(config('biteship.api_key')) || app()->runningUnitTests();

        if ($shouldCallBiteship) {
            try {
                $response = $biteshipService->checkRates($biteshipPayload);
                $pricing = $response['pricing'] ?? [];

                if (! empty($pricing) && is_array($pricing)) {
                    $formattedRates = [];
                    foreach ($pricing as $rate) {
                        $courierName = $rate['courier_name'] ?? $rate['courier_service_name'] ?? 'Kurir';
                        $courierCode = strtolower((string) ($rate['courier_code'] ?? 'courier'));
                        $serviceCode = strtolower((string) ($rate['courier_service_code'] ?? 'std'));
                        $serviceName = $rate['courier_service_name'] ?? strtoupper($serviceCode);
                        $originalPrice = (int) ($rate['price'] ?? 15000);
                        $etd = $rate['shipment_duration_range'] ?? $rate['duration'] ?? '1-2 Hari Kerja';

                        $tier = match ($serviceCode) {
                            'instant', 'same_day', 'sameday' => 'instant',
                            'next_day', 'nextday', 'best', 'yes', 'ons' => 'priority',
                            default => 'standard'
                        };

                        $isInstantOption = ($tier === 'instant');
                        $available = $isInstantOption ? $isInstantEligible : true;
                        $disabled = ! $available;
                        $disabledReason = $disabled ? 'Di luar area jangkauan (Khusus Jabodetabek / Max 30km)' : null;
                        $freeApplied = ! $disabled && $isFreeShippingEligible && $tier === 'standard';
                        $effectivePrice = $freeApplied ? 0 : $originalPrice;

                        $formattedRates[] = [
                            'id' => "biteship-{$courierCode}-{$serviceCode}",
                            'courier' => $courierName,
                            'courier_code' => $courierCode,
                            'service' => $serviceName,
                            'service_code' => $serviceCode,
                            'name' => "{$courierName} ({$serviceName})",
                            'cost' => $effectivePrice,
                            'original_cost' => $originalPrice,
                            'is_free_shipping' => $freeApplied,
                            'formatted_cost' => $freeApplied ? 'Gratis' : 'Rp ' . number_format($effectivePrice, 0, ',', '.'),
                            'etd' => $disabled ? 'Tidak Tersedia di Lokasi Ini' : "Estimasi tiba: {$etd}",
                            'type' => $rate['type'] ?? 'drop_off',
                            'tier' => $tier,
                            'available' => $available,
                            'disabled' => $disabled,
                            'disabled_reason' => $disabledReason,
                        ];
                    }

                    if (! empty($formattedRates)) {
                        usort($formattedRates, fn ($a, $b) => $a['cost'] <=> $b['cost']);

                        return response()->json([
                            'success' => true,
                            'source' => 'biteship_live',
                            'total_weight_grams' => $totalWeight,
                            'free_shipping_applied' => $isFreeShippingEligible,
                            'destination_eligible_for_instant' => $isInstantEligible,
                            'data' => $formattedRates,
                        ]);
                    }
                }
            } catch (Exception $e) {
                Log::warning('Biteship rates API failed or returned empty: ' . $e->getMessage());
            }
        }

        // Fallback rates scaled accurately by weight (per kg) and destination zone
        $billableKg = max(1, (int) ceil($totalWeight / 1000));
        $zoneMultiplier = $this->resolveZoneMultiplier(
            $destPostalCode,
            $validated['destination_province'] ?? null,
        );
        $defaultStandardBase = max(10000, (int) ($checkoutSettings['default_shipping_fee'] ?? 15000));

        $fallbackDefinitions = [
            [
                'id' => 'jne-reg',
                'courier' => 'JNE Express',
                'courier_code' => 'jne',
                'service' => 'REG (Reguler)',
                'service_code' => 'reg',
                'name' => 'JNE Express (REG)',
                'base_cost' => $defaultStandardBase,
                'etd' => 'Estimasi tiba: 2-3 Hari Kerja',
                'tier' => 'standard',
            ],
            [
                'id' => 'sicepat-reg',
                'courier' => 'SiCepat Ekspres',
                'courier_code' => 'sicepat',
                'service' => 'REG (Reguler)',
                'service_code' => 'reg',
                'name' => 'SiCepat Ekspres (REG)',
                'base_cost' => $defaultStandardBase,
                'etd' => 'Estimasi tiba: 1-2 Hari Kerja',
                'tier' => 'standard',
            ],
            [
                'id' => 'jnt-ez',
                'courier' => 'J&T Express',
                'courier_code' => 'jnt',
                'service' => 'EZ (Ekonomi Kilat)',
                'service_code' => 'ez',
                'name' => 'J&T Express (EZ)',
                'base_cost' => max(12000, $defaultStandardBase - 1000),
                'etd' => 'Estimasi tiba: 2-4 Hari Kerja',
                'tier' => 'standard',
            ],
            [
                'id' => 'sicepat-best',
                'courier' => 'SiCepat Ekspres',
                'courier_code' => 'sicepat',
                'service' => 'BEST (Besok Sampai Tujuan)',
                'service_code' => 'best',
                'name' => 'SiCepat BEST',
                'base_cost' => max(22000, $defaultStandardBase + 9000),
                'etd' => 'Estimasi tiba: Besok Tiba (1 Hari Kerja)',
                'tier' => 'priority',
            ],
            [
                'id' => 'instant-sameday',
                'courier' => 'GoSend / GrabExpress',
                'courier_code' => 'gojek',
                'service' => 'Instant Sameday',
                'service_code' => 'instant',
                'name' => 'Instant Sameday (Grab / Gojek)',
                'base_cost' => 32000,
                'etd' => $isInstantEligible ? 'Estimasi tiba: Hari Ini (3-6 Jam)' : 'Di Luar Area Jangkauan (Max 30km)',
                'tier' => 'instant',
            ],
        ];

        $fallbackRates = [];
        foreach ($fallbackDefinitions as $def) {
            $isInstantOption = $def['tier'] === 'instant';
            $available = $isInstantOption ? $isInstantEligible : true;
            $disabled = ! $available;
            $rawCost = (int) (round(($def['base_cost'] * $zoneMultiplier * $billableKg) / 1000) * 1000);
            $freeApplied = ! $disabled && $isFreeShippingEligible && $def['tier'] === 'standard';
            $cost = $freeApplied ? 0 : $rawCost;

            $fallbackRates[] = [
                'id' => $def['id'],
                'courier' => $def['courier'],
                'courier_code' => $def['courier_code'],
                'service' => $def['service'],
                'service_code' => $def['service_code'],
                'name' => $def['name'],
                'cost' => $cost,
                'original_cost' => $rawCost,
                'is_free_shipping' => $freeApplied,
                'formatted_cost' => $freeApplied ? 'Gratis' : 'Rp ' . number_format($cost, 0, ',', '.'),
                'etd' => $def['etd'],
                'tier' => $def['tier'],
                'available' => $available,
                'disabled' => $disabled,
                'disabled_reason' => $disabled ? 'Alamat di luar area jangkauan pengiriman instan (Khusus Jabodetabek / Max 30km)' : null,
            ];
        }

        return response()->json([
            'success' => true,
            'source' => 'fallback',
            'total_weight_grams' => $totalWeight,
            'free_shipping_applied' => $isFreeShippingEligible,
            'destination_eligible_for_instant' => $isInstantEligible,
            'data' => $fallbackRates,
        ]);
    }

    /**
     * Check if destination postal code / city is eligible for Instant Sameday delivery (Max ~30-40km / Jabodetabek).
     */
    protected function isInstantDeliveryEligible(int $postalCode, ?string $city = null, ?string $province = null): bool
    {
        $codeStr = (string) $postalCode;
        $twoDigits = substr($codeStr, 0, 2);

        // Jabodetabek Postal Code Prefixes: 10, 11, 12, 13, 14, 15, 16, 17
        $jabodetabekPrefixes = ['10', '11', '12', '13', '14', '15', '16', '17'];
        if (in_array($twoDigits, $jabodetabekPrefixes, true)) {
            return true;
        }

        if ($province && str_contains(strtolower($province), 'dki jakarta')) {
            return true;
        }

        if (! empty($city)) {
            $cityLower = strtolower(trim($city));
            $allowedKeywords = ['jakarta', 'depok', 'tangerang', 'bekasi', 'bogor', 'tangsel'];
            foreach ($allowedKeywords as $kw) {
                if (str_contains($cityLower, $kw)) {
                    return true;
                }
            }
        }

        return false;
    }

    /**
     * Approximate Indonesian shipping zone multiplier when Biteship live API is unavailable.
     */
    protected function resolveZoneMultiplier(int $postalCode, ?string $province = null): float
    {
        $twoDigits = substr((string) $postalCode, 0, 2);
        if (in_array($twoDigits, ['10', '11', '12', '13', '14', '15', '16', '17'], true)) {
            return 1.0; // Jabodetabek
        }
        if (in_array(substr((string) $postalCode, 0, 1), ['4', '5', '6'], true)) {
            return 1.15; // Rest of Java (West, Central, East, DIY, Banten)
        }
        if ($province) {
            $p = strtolower($province);
            if (str_contains($p, 'jawa') || str_contains($p, 'banten') || str_contains($p, 'yogyakarta')) {
                return 1.15;
            }
            if (str_contains($p, 'bali')) {
                return 1.45;
            }
            if (str_contains($p, 'papua') || str_contains($p, 'maluku')) {
                return 2.2;
            }
        }

        return 1.65;
    }
}
