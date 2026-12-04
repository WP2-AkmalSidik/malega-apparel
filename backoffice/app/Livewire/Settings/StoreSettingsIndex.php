<?php

namespace App\Livewire\Settings;

use App\Models\StoreSetting;
use Livewire\Attributes\Layout;
use Livewire\Attributes\Title;
use Livewire\Component;

#[Title('Pengaturan Toko & Biaya | Malega Apparel Backoffice')]
#[Layout('layouts.app')]
class StoreSettingsIndex extends Component
{
    public int $service_fee = 1000;

    public bool $insurance_enabled = true;

    public int $insurance_fee = 10000;

    public bool $gift_box_enabled = true;

    public int $gift_box_fee = 15000;

    public int $free_shipping_threshold = 500000;

    public int $default_shipping_fee = 15000;

    public int $tax_percentage = 0;

    public bool $cod_enabled = true;

    public int $cod_fee = 0;

    public function mount(): void
    {
        $this->loadFromSettings();
    }

    protected function loadFromSettings(): void
    {
        $fees = StoreSetting::checkoutFees(true);
        $this->service_fee = (int) $fees['service_fee'];
        $this->insurance_enabled = (bool) $fees['insurance_enabled'];
        $this->insurance_fee = (int) $fees['insurance_fee'];
        $this->gift_box_enabled = (bool) $fees['gift_box_enabled'];
        $this->gift_box_fee = (int) $fees['gift_box_fee'];
        $this->free_shipping_threshold = (int) $fees['free_shipping_threshold'];
        $this->default_shipping_fee = (int) $fees['default_shipping_fee'];
        $this->tax_percentage = (int) $fees['tax_percentage'];
        $this->cod_enabled = (bool) $fees['cod_enabled'];
        $this->cod_fee = (int) $fees['cod_fee'];
    }

    public function save(): void
    {
        $validated = $this->validate([
            'service_fee' => ['required', 'integer', 'min:0', 'max:10000000'],
            'insurance_enabled' => ['boolean'],
            'insurance_fee' => ['required', 'integer', 'min:0', 'max:10000000'],
            'gift_box_enabled' => ['boolean'],
            'gift_box_fee' => ['required', 'integer', 'min:0', 'max:10000000'],
            'free_shipping_threshold' => ['required', 'integer', 'min:0', 'max:100000000'],
            'default_shipping_fee' => ['required', 'integer', 'min:0', 'max:10000000'],
            'tax_percentage' => ['required', 'integer', 'min:0', 'max:100'],
            'cod_enabled' => ['boolean'],
            'cod_fee' => ['required', 'integer', 'min:0', 'max:10000000'],
        ]);

        StoreSetting::updateCheckoutFees($validated);

        $this->dispatch('toast', [
            'type' => 'success',
            'title' => 'Pengaturan Disimpan',
            'message' => 'Biaya tambahan & kebijakan checkout berhasil diperbarui dan langsung aktif di Storefront.',
        ]);
    }

    public function resetDefaults(): void
    {
        $defaults = StoreSetting::defaultCheckoutFees();
        StoreSetting::updateCheckoutFees($defaults);
        $this->loadFromSettings();

        $this->dispatch('toast', [
            'type' => 'info',
            'title' => 'Reset ke Default',
            'message' => 'Pengaturan biaya dikembalikan ke nilai bawaan standar.',
        ]);
    }

    public function render()
    {
        $sampleSubtotal = 189000;
        $sampleShipping = $this->default_shipping_fee;
        $sampleInsurance = $this->insurance_enabled ? $this->insurance_fee : 0;
        $sampleTax = $this->tax_percentage > 0 ? (int) round(($sampleSubtotal * $this->tax_percentage) / 100) : 0;
        $sampleTotal = $sampleSubtotal + $sampleShipping + $sampleInsurance + $this->service_fee + $sampleTax;

        return view('livewire.settings.store-settings-index', [
            'sampleSubtotal' => $sampleSubtotal,
            'sampleShipping' => $sampleShipping,
            'sampleInsurance' => $sampleInsurance,
            'sampleTax' => $sampleTax,
            'sampleTotal' => $sampleTotal,
        ]);
    }
}
