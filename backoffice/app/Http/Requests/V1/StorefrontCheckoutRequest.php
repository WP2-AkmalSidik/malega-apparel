<?php

namespace App\Http\Requests\V1;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StorefrontCheckoutRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'customer.name' => ['required', 'string', 'max:255'],
            'customer.email' => ['required', 'email', 'max:255'],
            'customer.phone' => ['required', 'string', 'max:30'],

            'items' => ['required', 'array', 'min:1'],
            'items.*.variant_id' => ['nullable'],
            'items.*.sku' => ['nullable', 'string', 'max:100'],
            'items.*.product_name' => ['nullable', 'string', 'max:255'],
            'items.*.variant_title' => ['nullable', 'string', 'max:255'],
            'items.*.quantity' => ['required', 'integer', 'min:1'],

            'payment_method' => ['nullable', 'string', 'max:50'],
            'payment_method_name' => ['nullable', 'string', 'max:100'],

            'shipping_address.recipient_name' => ['required', 'string', 'max:255'],
            'shipping_address.phone' => ['required', 'string', 'max:30'],
            'shipping_address.address_line1' => ['required', 'string', 'max:255'],
            'shipping_address.address_line2' => ['nullable', 'string', 'max:255'],
            'shipping_address.city' => ['required', 'string', 'max:100'],
            'shipping_address.province' => ['required', 'string', 'max:100'],
            'shipping_address.postal_code' => ['required', 'string', 'max:20'],
            'shipping_address.area_id' => ['nullable', 'string', 'max:120'],
            'shipping_address.courier_name' => ['nullable', 'string', 'max:100'],
            'courier_company' => ['nullable', 'string', 'max:50'],
            'courier_type' => ['nullable', 'string', 'max:50'],

            'shipping_total' => ['nullable', 'integer', 'min:0'],
            'service_fee' => ['nullable', 'integer', 'min:0'],
            'use_insurance' => ['nullable', 'boolean'],
            'use_gift_box' => ['nullable', 'boolean'],
            'voucher_code' => ['nullable', 'string', 'max:50'],
            'voucher_codes' => ['nullable', 'array'],
            'voucher_codes.*' => ['string', 'max:50'],
            'return_url' => [
                'nullable',
                'url',
                function ($attribute, $value, $fail) {
                    $host = parse_url($value, PHP_URL_HOST);
                    $allowed = ['malega.my.id', 'store.malega.my.id', 'localhost', '127.0.0.1'];
                    if (! in_array($host, $allowed, true) && ! str_ends_with((string) $host, '.malega.my.id')) {
                        $fail('Domain tujuan pengalihan (return_url) tidak diizinkan untuk alasan keamanan.');
                    }
                },
            ],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }
}
