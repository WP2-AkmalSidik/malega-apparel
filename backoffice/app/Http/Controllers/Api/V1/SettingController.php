<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\StoreSetting;
use Illuminate\Http\JsonResponse;

class SettingController extends Controller
{
    /**
     * Public checkout & additional fee settings for storefronts.
     */
    public function checkout(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => StoreSetting::checkoutFees(true),
        ]);
    }
}
