<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Schema;

class StoreSetting extends Model
{
    protected $fillable = [
        'key',
        'value',
        'type',
        'group',
        'label',
        'description',
    ];

    /**
     * Default values when store_settings table is populated.
     *
     * @return array<string, int|bool|string>
     */
    public static function defaultCheckoutFees(): array
    {
        return [
            'service_fee' => 1000,
            'insurance_fee' => 10000,
            'insurance_enabled' => true,
            'gift_box_fee' => 15000,
            'gift_box_enabled' => true,
            'free_shipping_threshold' => 500000,
            'default_shipping_fee' => 15000,
            'tax_percentage' => 0,
            'cod_fee' => 0,
            'cod_enabled' => true,
        ];
    }

    /**
     * Metadata definitions for StoreSetting seeding and UI rendering.
     *
     * @return array<string, array{type: string, label: string, description: string, default: int|bool|string}>
     */
    public static function definitions(): array
    {
        return [
            'service_fee' => [
                'type' => 'integer',
                'label' => 'Biaya Layanan (Platform Fee)',
                'description' => 'Biaya layanan tetap per transaksi checkout (set 0 untuk menonaktifkan).',
                'default' => 1000,
            ],
            'insurance_enabled' => [
                'type' => 'boolean',
                'label' => 'Aktifkan Opsi Asuransi Pengiriman',
                'description' => 'Menampilkan pilihan asuransi pengiriman pada halaman checkout.',
                'default' => true,
            ],
            'insurance_fee' => [
                'type' => 'integer',
                'label' => 'Biaya Asuransi Pengiriman',
                'description' => 'Nominal biaya proteksi/asuransi paket jika dipilih pelanggan.',
                'default' => 10000,
            ],
            'gift_box_enabled' => [
                'type' => 'boolean',
                'label' => 'Aktifkan Opsi Malega Hardbox',
                'description' => 'Menampilkan pilihan kemasan kado eksklusif (Hardbox) di checkout.',
                'default' => true,
            ],
            'gift_box_fee' => [
                'type' => 'integer',
                'label' => 'Biaya Exclusive Malega Hardbox',
                'description' => 'Nominal biaya tambahan kemasan eksklusif / gift box.',
                'default' => 15000,
            ],
            'free_shipping_threshold' => [
                'type' => 'integer',
                'label' => 'Minimal Belanja Gratis Ongkir',
                'description' => 'Ambang batas subtotal untuk gratis ongkir reguler (set 0 untuk nonaktifkan).',
                'default' => 500000,
            ],
            'default_shipping_fee' => [
                'type' => 'integer',
                'label' => 'Ongkos Kirim Reguler Default',
                'description' => 'Estimasi ongkos kirim reguler saat kurir eksternal dalam mode fallback.',
                'default' => 15000,
            ],
            'tax_percentage' => [
                'type' => 'integer',
                'label' => 'Persentase Pajak / PPN (%)',
                'description' => 'Persentase pajak tambahan (0 = harga sudah termasuk pajak / tidak ada PPN).',
                'default' => 0,
            ],
            'cod_enabled' => [
                'type' => 'boolean',
                'label' => 'Aktifkan Pembayaran COD',
                'description' => 'Mengizinkan pelanggan memilih metode Bayar di Tempat (COD).',
                'default' => true,
            ],
            'cod_fee' => [
                'type' => 'integer',
                'label' => 'Biaya Tambahan COD',
                'description' => 'Biaya penanganan kurir tambahan apabila pelanggan memilih COD.',
                'default' => 0,
            ],
        ];
    }

    /**
     * Fetch checkout fee settings from DB.
     * Returns zeroed service_fee if no rows are persisted yet (keeps isolated unit/feature tests deterministic).
     *
     * @return array<string, mixed>
     */
    public static function checkoutFees(bool $withPublicDefaults = true): array
    {
        $defaults = static::defaultCheckoutFees();

        try {
            if (! Schema::hasTable('store_settings')) {
                return $withPublicDefaults ? $defaults : array_merge($defaults, ['service_fee' => 0]);
            }

            $rows = static::where('group', 'checkout')->get()->keyBy('key');
            if ($rows->isEmpty()) {
                return $withPublicDefaults ? $defaults : array_merge($defaults, ['service_fee' => 0]);
            }

            $result = $defaults;
            foreach ($defaults as $key => $defaultVal) {
                if (! $rows->has($key)) {
                    continue;
                }
                $row = $rows->get($key);
                if ($row->type === 'boolean') {
                    $result[$key] = filter_var($row->value, FILTER_VALIDATE_BOOLEAN);
                } elseif ($row->type === 'integer') {
                    $result[$key] = max(0, (int) $row->value);
                } else {
                    $result[$key] = $row->value;
                }
            }

            return $result;
        } catch (\Throwable) {
            return $withPublicDefaults ? $defaults : array_merge($defaults, ['service_fee' => 0]);
        }
    }

    /**
     * Persist checkout settings as key-value rows.
     *
     * @param array<string, mixed> $values
     */
    public static function updateCheckoutFees(array $values): void
    {
        $defs = static::definitions();

        foreach ($defs as $key => $meta) {
            if (! array_key_exists($key, $values)) {
                continue;
            }
            $val = $values[$key];
            $stored = $meta['type'] === 'boolean'
                ? ($val ? '1' : '0')
                : (string) max(0, (int) $val);

            static::updateOrCreate(
                ['key' => $key],
                [
                    'value' => $stored,
                    'type' => $meta['type'],
                    'group' => 'checkout',
                    'label' => $meta['label'],
                    'description' => $meta['description'],
                ]
            );
        }
    }
}
