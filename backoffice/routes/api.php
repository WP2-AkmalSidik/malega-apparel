<?php

use App\Http\Controllers\Api\V1\CategoryController;
use App\Http\Controllers\Api\V1\CollectionController;
use App\Http\Controllers\Api\V1\OrderController;
use App\Http\Controllers\Api\V1\ProductController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes — Malega Apparel Storefront REST API v1
|--------------------------------------------------------------------------
*/

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

// Storefront Public REST API v1
Route::prefix('v1')->name('api.v1.')->group(function () {
    // 1. Catalog Endpoints
    Route::get('/categories', [CategoryController::class, 'index'])->name('categories.index');
    Route::get('/collections', [CollectionController::class, 'index'])->name('collections.index');
    Route::get('/collections/{slug}', [CollectionController::class, 'show'])->name('collections.show');
    Route::get('/products', [ProductController::class, 'index'])->name('products.index');
    Route::get('/products/{slug}', [ProductController::class, 'show'])->name('products.show');
    Route::get('/products/{id}/reviews', [\App\Http\Controllers\Api\V1\ProductReviewController::class, 'index'])->name('products.reviews.index');
    Route::post('/products/{id}/reviews', [\App\Http\Controllers\Api\V1\ProductReviewController::class, 'store'])->name('products.reviews.store')->middleware('throttle:15,1');

    // 2. Order & Checkout Endpoints
    Route::post('/orders/checkout', [OrderController::class, 'checkout'])->name('orders.checkout')->middleware('throttle:15,1');
    Route::get('/orders/{order_number}', [OrderController::class, 'track'])->name('orders.track')->middleware('throttle:60,1');

    // 3. Payment Gateway Endpoints (Duitku)
    Route::get('/payments/methods', [\App\Http\Controllers\Api\V1\PaymentController::class, 'methods'])->name('payments.methods');
    Route::post('/payments/invoice', [\App\Http\Controllers\Api\V1\PaymentController::class, 'createInvoice'])->name('payments.invoice')->middleware('throttle:30,1');
    Route::get('/payments/status/{order_number}', [\App\Http\Controllers\Api\V1\PaymentController::class, 'status'])->name('payments.status')->middleware('throttle:60,1');

    // 4. Customer Authentication & Account Endpoints
    Route::get('/customers/auth-config', [\App\Http\Controllers\Api\V1\CustomerAuthController::class, 'authConfig'])->name('customers.auth-config');
    Route::post('/customers/register', [\App\Http\Controllers\Api\V1\CustomerAuthController::class, 'register'])->name('customers.register')->middleware('throttle:10,1');
    Route::post('/customers/login', [\App\Http\Controllers\Api\V1\CustomerAuthController::class, 'login'])->name('customers.login')->middleware('throttle:10,1');
    Route::post('/customers/google', [\App\Http\Controllers\Api\V1\CustomerAuthController::class, 'google'])->name('customers.google')->middleware('throttle:15,1');
    Route::post('/customers/logout', [\App\Http\Controllers\Api\V1\CustomerAuthController::class, 'logout'])->name('customers.logout');
    Route::get('/customers/me', [\App\Http\Controllers\Api\V1\CustomerAuthController::class, 'me'])->name('customers.me');
    Route::put('/customers/profile', [\App\Http\Controllers\Api\V1\CustomerAuthController::class, 'updateProfile'])->name('customers.profile');
    Route::put('/customers/password', [\App\Http\Controllers\Api\V1\CustomerAuthController::class, 'updatePassword'])->name('customers.password');
    Route::get('/customers/addresses', [\App\Http\Controllers\Api\V1\CustomerAuthController::class, 'addresses'])->name('customers.addresses.index');
    Route::post('/customers/addresses', [\App\Http\Controllers\Api\V1\CustomerAuthController::class, 'storeAddress'])->name('customers.addresses.store');
    Route::put('/customers/addresses/{addressId}', [\App\Http\Controllers\Api\V1\CustomerAuthController::class, 'updateAddress'])->name('customers.addresses.update');
    Route::delete('/customers/addresses/{addressId}', [\App\Http\Controllers\Api\V1\CustomerAuthController::class, 'destroyAddress'])->name('customers.addresses.destroy');
    Route::patch('/customers/addresses/{addressId}/default', [\App\Http\Controllers\Api\V1\CustomerAuthController::class, 'setDefaultAddress'])->name('customers.addresses.default');
    Route::post('/customers/wishlist', [\App\Http\Controllers\Api\V1\CustomerAuthController::class, 'syncWishlist'])->name('customers.wishlist');
    Route::get('/customers/orders', [\App\Http\Controllers\Api\V1\CustomerAuthController::class, 'orders'])->name('customers.orders');
    Route::get('/customers/reviews', [\App\Http\Controllers\Api\V1\ProductReviewController::class, 'customerReviews'])->name('customers.reviews');

    // 5. Logistics & Shipping Endpoints (Biteship)
    Route::get('/shipping/areas', [\App\Http\Controllers\Api\V1\ShippingController::class, 'areas'])->name('shipping.areas')->middleware('throttle:60,1');
    Route::post('/shipping/rates', [\App\Http\Controllers\Api\V1\ShippingController::class, 'rates'])->name('shipping.rates');
    Route::post('/webhooks/biteship', [\App\Http\Controllers\Api\V1\BiteshipWebhookController::class, 'handle'])->name('webhooks.biteship');
    Route::post('/webhooks/duitku', [\App\Http\Controllers\Api\V1\DuitkuWebhookController::class, 'handle'])->name('webhooks.duitku');

    // 6. Marketing & Promotion Endpoints (Vouchers & Membership Tiers)
    Route::post('/vouchers/validate', [\App\Http\Controllers\Api\V1\VoucherController::class, 'validateCode'])->name('vouchers.validate')->middleware('throttle:30,1');
    Route::get('/vouchers/public', [\App\Http\Controllers\Api\V1\VoucherController::class, 'publicList'])->name('vouchers.public');
    Route::get('/membership-tiers', [\App\Http\Controllers\Api\V1\MembershipTierController::class, 'index'])->name('membership-tiers.index');

    // 7. Storefront Dynamic Checkout Settings
    Route::get('/settings/checkout', [\App\Http\Controllers\Api\V1\SettingController::class, 'checkout'])->name('settings.checkout');
});
