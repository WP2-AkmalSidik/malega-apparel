<?php

namespace Database\Seeders;

use App\Models\StoreSetting;
use Illuminate\Database\Seeder;

class StoreSettingSeeder extends Seeder
{
    /**
     * Seed default checkout fee and store configuration settings.
     */
    public function run(): void
    {
        foreach (StoreSetting::definitions() as $key => $meta) {
            $defaultVal = $meta['type'] === 'boolean'
                ? ($meta['default'] ? '1' : '0')
                : (string) $meta['default'];

            StoreSetting::firstOrCreate(
                ['key' => $key],
                [
                    'value' => $defaultVal,
                    'type' => $meta['type'],
                    'group' => 'checkout',
                    'label' => $meta['label'],
                    'description' => $meta['description'],
                ]
            );
        }
    }
}
