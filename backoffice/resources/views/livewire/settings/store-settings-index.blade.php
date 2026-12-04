<div class="space-y-6">
    <!-- Header Card -->
    <div class="rounded-2xl border border-[#CBAC70]/25 bg-[#0E1736]/80 p-5 sm:p-6 shadow-lg">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
                <p class="text-[10px] font-mono uppercase tracking-[0.2em] text-[#CBAC70]">Pengaturan Toko &amp; Checkout</p>
                <h2 class="text-lg font-bold text-slate-100 mt-1">Biaya Tambahan, Asuransi, Layanan &amp; Kebijakan Ongkir</h2>
                <p class="text-xs text-slate-400 mt-0.5">
                    Seluruh nominal di bawah bersifat server-authoritative dan otomatis tersinkronisasi ke halaman Bag &amp; Checkout Storefront.
                </p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
                <button
                    type="button"
                    wire:click="resetDefaults"
                    class="px-3.5 py-2 rounded-xl border border-slate-700 bg-slate-800/70 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition-colors cursor-pointer"
                >
                    Reset Default
                </button>
                <button
                    type="button"
                    wire:click="save"
                    wire:loading.attr="disabled"
                    class="px-4 py-2 rounded-xl bg-gradient-to-r from-[#CBAC70] to-[#BD9B58] hover:from-[#DFB67A] hover:to-[#CBAC70] text-[#0B132B] font-bold text-xs shadow-md shadow-[#CBAC70]/15 transition-all cursor-pointer disabled:opacity-50"
                >
                    <span wire:loading.remove wire:target="save">Simpan Pengaturan</span>
                    <span wire:loading wire:target="save">Menyimpan...</span>
                </button>
            </div>
        </div>
    </div>

    <form wire:submit="save" class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <!-- Left 8 cols: Form Controls -->
        <div class="lg:col-span-8 space-y-5">
            <!-- 1. Biaya Layanan, Pajak & COD -->
            <div class="rounded-2xl border border-slate-800 bg-[#0B132B] p-5 space-y-4 shadow-md">
                <div class="flex items-center gap-2 pb-2 border-b border-white/5">
                    <span class="w-5 h-5 rounded-full bg-[#CBAC70]/20 text-[#CBAC70] font-bold text-[10px] flex items-center justify-center">1</span>
                    <h3 class="text-xs font-semibold uppercase tracking-wider text-slate-200">Biaya Layanan, Pajak &amp; COD</h3>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <!-- Biaya Layanan -->
                    <div class="space-y-1.5">
                        <div class="flex items-center justify-between">
                            <label for="set-service-fee" class="text-[10px] font-mono font-bold uppercase tracking-wider text-[#CBAC70]">
                                Biaya Layanan (Platform Fee)
                            </label>
                            <span class="text-[10px] font-mono text-slate-400">Rp {{ number_format($service_fee, 0, ',', '.') }}</span>
                        </div>
                        <div class="relative">
                            <span class="absolute left-3 top-2.5 text-xs font-mono font-bold text-slate-400">Rp</span>
                            <input
                                id="set-service-fee"
                                type="number"
                                min="0"
                                step="500"
                                wire:model.live="service_fee"
                                class="w-full h-10 bg-[#070C1A] border border-slate-700/80 rounded-xl pl-9 pr-3 text-xs font-mono text-slate-100 focus:outline-none focus:border-[#CBAC70]"
                            >
                        </div>
                        <p class="text-[10px] text-slate-500">Set ke <code class="text-slate-300">0</code> jika tidak ingin mengenakan biaya layanan.</p>
                        @error('service_fee') <p class="text-[10px] text-rose-400">{{ $message }}</p> @enderror
                    </div>

                    <!-- Persentase Pajak / PPN -->
                    <div class="space-y-1.5">
                        <div class="flex items-center justify-between">
                            <label for="set-tax-pct" class="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-300">
                                Persentase Pajak / PPN (%)
                            </label>
                            <span class="text-[10px] font-mono text-[#CBAC70]">{{ $tax_percentage }}%</span>
                        </div>
                        <div class="relative">
                            <input
                                id="set-tax-pct"
                                type="number"
                                min="0"
                                max="100"
                                wire:model.live="tax_percentage"
                                class="w-full h-10 bg-[#070C1A] border border-slate-700/80 rounded-xl pl-3 pr-8 text-xs font-mono text-slate-100 focus:outline-none focus:border-[#CBAC70]"
                            >
                            <span class="absolute right-3 top-2.5 text-xs font-mono font-bold text-slate-400">%</span>
                        </div>
                        <p class="text-[10px] text-slate-500">Set <code class="text-slate-300">0</code> apabila harga katalog sudah termasuk pajak.</p>
                        @error('tax_percentage') <p class="text-[10px] text-rose-400">{{ $message }}</p> @enderror
                    </div>

                    <!-- Toggle COD & Biaya COD -->
                    <div class="sm:col-span-2 rounded-xl border border-slate-800 bg-[#070C1A] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <label class="inline-flex items-center gap-2.5 cursor-pointer">
                            <input type="checkbox" wire:model.live="cod_enabled" class="w-4 h-4 rounded bg-[#0B132B] border-slate-700 text-[#CBAC70] focus:ring-[#CBAC70]">
                            <div>
                                <p class="text-xs font-semibold text-slate-200">Aktifkan Pembayaran COD (Bayar di Tempat)</p>
                                <p class="text-[10px] text-slate-500">Pelanggan dapat memilih COD saat checkout.</p>
                            </div>
                        </label>
                        <div class="w-full sm:w-48">
                            <label class="block text-[9px] font-mono uppercase text-slate-400 mb-1">Biaya Tambahan COD</label>
                            <div class="relative">
                                <span class="absolute left-2.5 top-2 text-[11px] font-mono text-slate-400">Rp</span>
                                <input
                                    type="number"
                                    min="0"
                                    step="500"
                                    wire:model.live="cod_fee"
                                    class="w-full h-8 bg-[#0B132B] border border-slate-700/80 rounded-lg pl-8 pr-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-[#CBAC70]"
                                >
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- 2. Add-on Pengiriman (Asuransi & Kemasan Hardbox) -->
            <div class="rounded-2xl border border-slate-800 bg-[#0B132B] p-5 space-y-4 shadow-md">
                <div class="flex items-center gap-2 pb-2 border-b border-white/5">
                    <span class="w-5 h-5 rounded-full bg-[#CBAC70]/20 text-[#CBAC70] font-bold text-[10px] flex items-center justify-center">2</span>
                    <h3 class="text-xs font-semibold uppercase tracking-wider text-slate-200">Add-on Asuransi &amp; Kemasan Eksklusif</h3>
                </div>

                <div class="space-y-3">
                    <!-- Asuransi Pengiriman -->
                    <div class="rounded-xl border border-slate-800 bg-[#070C1A] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <label class="inline-flex items-center gap-2.5 cursor-pointer">
                            <input type="checkbox" wire:model.live="insurance_enabled" class="w-4 h-4 rounded bg-[#0B132B] border-slate-700 text-[#CBAC70] focus:ring-[#CBAC70]">
                            <div>
                                <p class="text-xs font-semibold text-slate-200">Asuransi Pengiriman</p>
                                <p class="text-[10px] text-slate-500">Tampilkan opsi proteksi pengiriman pada halaman checkout.</p>
                            </div>
                        </label>
                        <div class="w-full sm:w-48">
                            <label class="block text-[9px] font-mono uppercase text-[#CBAC70] mb-1">Biaya Asuransi</label>
                            <div class="relative">
                                <span class="absolute left-2.5 top-2 text-[11px] font-mono text-slate-400">Rp</span>
                                <input
                                    type="number"
                                    min="0"
                                    step="500"
                                    wire:model.live="insurance_fee"
                                    class="w-full h-8 bg-[#0B132B] border border-slate-700/80 rounded-lg pl-8 pr-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-[#CBAC70]"
                                >
                            </div>
                        </div>
                    </div>

                    <!-- Exclusive Malega Hardbox -->
                    <div class="rounded-xl border border-slate-800 bg-[#070C1A] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <label class="inline-flex items-center gap-2.5 cursor-pointer">
                            <input type="checkbox" wire:model.live="gift_box_enabled" class="w-4 h-4 rounded bg-[#0B132B] border-slate-700 text-[#CBAC70] focus:ring-[#CBAC70]">
                            <div>
                                <p class="text-xs font-semibold text-slate-200">Exclusive Malega Hardbox</p>
                                <p class="text-[10px] text-slate-500">Tampilkan opsi kemasan hardbox eksklusif pada checkout.</p>
                            </div>
                        </label>
                        <div class="w-full sm:w-48">
                            <label class="block text-[9px] font-mono uppercase text-[#CBAC70] mb-1">Biaya Hardbox</label>
                            <div class="relative">
                                <span class="absolute left-2.5 top-2 text-[11px] font-mono text-slate-400">Rp</span>
                                <input
                                    type="number"
                                    min="0"
                                    step="500"
                                    wire:model.live="gift_box_fee"
                                    class="w-full h-8 bg-[#0B132B] border border-slate-700/80 rounded-lg pl-8 pr-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-[#CBAC70]"
                                >
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- 3. Kebijakan Ongkos Kirim -->
            <div class="rounded-2xl border border-slate-800 bg-[#0B132B] p-5 space-y-4 shadow-md">
                <div class="flex items-center gap-2 pb-2 border-b border-white/5">
                    <span class="w-5 h-5 rounded-full bg-[#CBAC70]/20 text-[#CBAC70] font-bold text-[10px] flex items-center justify-center">3</span>
                    <h3 class="text-xs font-semibold uppercase tracking-wider text-slate-200">Kebijakan Ongkos Kirim</h3>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div class="space-y-1.5">
                        <div class="flex items-center justify-between">
                            <label for="set-free-ship" class="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-300">
                                Minimal Gratis Ongkir
                            </label>
                            <span class="text-[10px] font-mono text-emerald-400">Rp {{ number_format($free_shipping_threshold, 0, ',', '.') }}</span>
                        </div>
                        <div class="relative">
                            <span class="absolute left-3 top-2.5 text-xs font-mono font-bold text-slate-400">Rp</span>
                            <input
                                id="set-free-ship"
                                type="number"
                                min="0"
                                step="10000"
                                wire:model.live="free_shipping_threshold"
                                class="w-full h-10 bg-[#070C1A] border border-slate-700/80 rounded-xl pl-9 pr-3 text-xs font-mono text-slate-100 focus:outline-none focus:border-[#CBAC70]"
                            >
                        </div>
                        <p class="text-[10px] text-slate-500">Progress bar gratis ongkir di Bag/Drawer akan mengikuti angka ini (0 = nonaktif).</p>
                    </div>

                    <div class="space-y-1.5">
                        <div class="flex items-center justify-between">
                            <label for="set-def-ship" class="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-300">
                                Ongkir Reguler Default
                            </label>
                            <span class="text-[10px] font-mono text-slate-400">Rp {{ number_format($default_shipping_fee, 0, ',', '.') }}</span>
                        </div>
                        <div class="relative">
                            <span class="absolute left-3 top-2.5 text-xs font-mono font-bold text-slate-400">Rp</span>
                            <input
                                id="set-def-ship"
                                type="number"
                                min="0"
                                step="1000"
                                wire:model.live="default_shipping_fee"
                                class="w-full h-10 bg-[#070C1A] border border-slate-700/80 rounded-xl pl-9 pr-3 text-xs font-mono text-slate-100 focus:outline-none focus:border-[#CBAC70]"
                            >
                        </div>
                        <p class="text-[10px] text-slate-500">Digunakan sebagai estimasi awal di Bag &amp; fallback saat API kurir tidak aktif.</p>
                    </div>
                </div>
            </div>
        </div>

        <!-- Right 4 cols: Live Checkout Simulation Preview -->
        <div class="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
            <div class="rounded-2xl border border-[#CBAC70]/35 bg-[#0E1736] p-5 shadow-lg space-y-4">
                <div class="flex items-center justify-between border-b border-white/10 pb-3">
                    <h3 class="text-xs font-mono font-bold uppercase tracking-wider text-[#CBAC70]">Simulasi Ringkasan Checkout</h3>
                    <span class="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">Live Preview</span>
                </div>

                <dl class="space-y-2.5 text-xs">
                    <div class="flex justify-between">
                        <dt class="text-slate-400">Subtotal (contoh 1 item)</dt>
                        <dd class="font-mono text-slate-200">Rp {{ number_format($sampleSubtotal, 0, ',', '.') }}</dd>
                    </div>
                    <div class="flex justify-between">
                        <dt class="text-slate-400">Ongkos Kirim</dt>
                        <dd class="font-mono text-slate-200">Rp {{ number_format($sampleShipping, 0, ',', '.') }}</dd>
                    </div>
                    @if($insurance_enabled)
                        <div class="flex justify-between">
                            <dt class="text-slate-400">Asuransi Pengiriman</dt>
                            <dd class="font-mono text-slate-200">Rp {{ number_format($sampleInsurance, 0, ',', '.') }}</dd>
                        </div>
                    @endif
                    <div class="flex justify-between">
                        <dt class="text-slate-400">Biaya Layanan</dt>
                        <dd class="font-mono text-slate-200">Rp {{ number_format($service_fee, 0, ',', '.') }}</dd>
                    </div>
                    @if($tax_percentage > 0)
                        <div class="flex justify-between">
                            <dt class="text-slate-400">Pajak / PPN ({{ $tax_percentage }}%)</dt>
                            <dd class="font-mono text-slate-200">Rp {{ number_format($sampleTax, 0, ',', '.') }}</dd>
                        </div>
                    @endif
                    <div class="flex justify-between border-t border-dashed border-white/15 pt-3 text-sm font-bold">
                        <dt class="text-slate-100">Total Tagihan</dt>
                        <dd class="font-mono text-[#CBAC70]">Rp {{ number_format($sampleTotal, 0, ',', '.') }}</dd>
                    </div>
                </dl>

                <button
                    type="submit"
                    wire:loading.attr="disabled"
                    class="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#CBAC70] to-[#BD9B58] hover:from-[#DFB67A] hover:to-[#CBAC70] text-[#0B132B] font-bold text-xs shadow-md transition-all cursor-pointer"
                >
                    Simpan Perubahan Biaya
                </button>
            </div>
        </div>
    </form>
</div>
