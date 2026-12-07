"use client";

import { useEffect, useState } from "react";
import { BiteshipAreaPicker } from "@/components/shared/biteship-area-picker";
import { INDONESIA_PROVINCES } from "@/data/indonesia-shipping";
import { isValidIndonesianPhone } from "@/lib/order-builder";
import type { SavedAddress } from "@/types/member";
import type { AddressLabel, ShippingAreaOption } from "@/types/order";

const ADDRESS_LABELS: AddressLabel[] = [
  "Rumah",
  "Kantor",
  "Apartemen",
  "Lainnya",
];

const FIELD_CLASS =
  "h-11 w-full rounded-xl border border-ink/15 bg-wall px-3.5 text-sm text-ink placeholder:text-muted transition-all focus:border-gold-deep focus:outline-none focus:ring-2 focus:ring-gold/25";

interface AddressFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingAddress?: SavedAddress | null;
  defaultRecipientName?: string;
  defaultPhone?: string;
  onSave: (payload: Omit<SavedAddress, "id">) => Promise<void>;
}

export function AddressFormModal({
  isOpen,
  onClose,
  editingAddress,
  defaultRecipientName = "",
  defaultPhone = "",
  onSave,
}: AddressFormModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <AddressFormModalBody
      key={editingAddress?.id ?? "new-address"}
      onClose={onClose}
      editingAddress={editingAddress}
      defaultRecipientName={defaultRecipientName}
      defaultPhone={defaultPhone}
      onSave={onSave}
    />
  );
}

function AddressFormModalBody({
  onClose,
  editingAddress,
  defaultRecipientName,
  defaultPhone,
  onSave,
}: Omit<AddressFormModalProps, "isOpen">) {
  const matchedProv =
    INDONESIA_PROVINCES.find((p) => p.name === editingAddress?.province) ??
    INDONESIA_PROVINCES[0];

  const [label, setLabel] = useState<AddressLabel>(
    editingAddress?.label ?? "Rumah",
  );
  const [recipientName, setRecipientName] = useState(
    editingAddress?.recipientName ?? defaultRecipientName ?? "",
  );
  const [phone, setPhone] = useState(
    editingAddress?.phone ?? defaultPhone ?? "",
  );
  const [province, setProvince] = useState(
    editingAddress?.province || matchedProv.name,
  );
  const [city, setCity] = useState(
    editingAddress?.city || matchedProv.cities[0],
  );
  const [district, setDistrict] = useState(editingAddress?.district ?? "");
  const [subDistrict, setSubDistrict] = useState(
    editingAddress?.subDistrict ?? "",
  );
  const [postalCode, setPostalCode] = useState(
    editingAddress?.postalCode ?? "",
  );
  const [areaId, setAreaId] = useState<string | undefined>(
    editingAddress?.areaId,
  );
  const [streetAddress, setStreetAddress] = useState(
    editingAddress?.streetAddress ?? "",
  );
  const [courierNote, setCourierNote] = useState(
    editingAddress?.courierNote ?? "",
  );
  const [isDefault, setIsDefault] = useState(
    editingAddress?.isDefault ?? false,
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const provObj =
    INDONESIA_PROVINCES.find((p) => p.name === province) ??
    INDONESIA_PROVINCES[0];
  const provinceOptions = INDONESIA_PROVINCES.some((p) => p.name === province)
    ? INDONESIA_PROVINCES.map((p) => p.name)
    : [province, ...INDONESIA_PROVINCES.map((p) => p.name)].filter(Boolean);
  const cityOptions = provObj.cities.includes(city)
    ? provObj.cities
    : [city, ...provObj.cities].filter(Boolean);

  const handleProvinceChange = (nextProv: string) => {
    setProvince(nextProv);
    setAreaId(undefined);
    const found = INDONESIA_PROVINCES.find((p) => p.name === nextProv);
    setCity(found?.cities[0] ?? "");
  };

  const handleAreaSelected = (area: ShippingAreaOption) => {
    if (area.province) setProvince(area.province);
    if (area.city) setCity(area.city);
    if (area.district) setDistrict(area.district);
    if (area.sub_district) setSubDistrict(area.sub_district);
    if (area.postal_code) setPostalCode(area.postal_code);
    setAreaId(area.area_id);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!recipientName.trim()) {
      setErrorMsg("Nama penerima wajib diisi.");
      return;
    }
    if (!isValidIndonesianPhone(phone)) {
      setErrorMsg("Nomor HP / WhatsApp Indonesia tidak valid.");
      return;
    }
    if (!district.trim() || !subDistrict.trim()) {
      setErrorMsg("Kecamatan dan Kelurahan/Desa wajib dilengkapi.");
      return;
    }
    if (!/^\d{5}$/.test(postalCode.trim())) {
      setErrorMsg("Kode pos harus berupa 5 digit angka.");
      return;
    }
    if (streetAddress.trim().length < 8) {
      setErrorMsg("Alamat lengkap minimal 8 karakter.");
      return;
    }

    setSaving(true);
    try {
      await onSave({
        label,
        recipientName: recipientName.trim(),
        phone: phone.trim(),
        province,
        city,
        district: district.trim(),
        subDistrict: subDistrict.trim(),
        postalCode: postalCode.trim(),
        areaId: areaId || undefined,
        streetAddress: streetAddress.trim(),
        courierNote: courierNote.trim() || undefined,
        isDefault,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Gagal menyimpan alamat.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editingAddress ? "Edit Alamat" : "Tambah Alamat Baru"}
    >
      <div
        className="absolute inset-0 bg-ink/55 backdrop-blur-xs"
        onClick={onClose}
      />

      <div className="relative z-10 max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-3xl border border-gold-deep/40 bg-wall-highlight p-5 shadow-2xl sm:p-6">
        <div className="flex items-center justify-between border-b border-dashed border-ink/15 pb-3">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-gold-deep">
              Buku Alamat Member
            </span>
            <h3 className="font-serif text-2xl text-ink">
              {editingAddress ? "Ubah Alamat Tersimpan" : "Tambah Alamat Baru"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form alamat"
            className="grid h-9 w-9 place-items-center rounded-full border border-ink/15 bg-wall text-ink transition-colors hover:bg-gold-soft"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
              <path
                d="M6 6l12 12M18 6L6 18"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-red-800/30 bg-red-50/90 px-3.5 py-2.5 text-xs text-red-900"
            >
              {errorMsg}
            </div>
          )}

          <div>
            <span className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-muted">
              Label Alamat
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {ADDRESS_LABELS.map((lbl) => (
                <button
                  key={lbl}
                  type="button"
                  onClick={() => setLabel(lbl)}
                  className={`h-9 rounded-full font-mono text-[11px] transition-colors ${
                    label === lbl
                      ? "bg-gold font-semibold text-ink"
                      : "border border-ink/15 bg-wall text-muted hover:text-ink"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-gold-deep/25 bg-wall/70 p-3">
            <BiteshipAreaPicker
              compact
              areaId={areaId}
              postalCode={postalCode}
              onSelectArea={handleAreaSelected}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">
                Nama Penerima *
              </label>
              <input
                type="text"
                required
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Nama lengkap penerima"
                className={FIELD_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">
                No. WhatsApp / HP *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="081234567890"
                className={`${FIELD_CLASS} font-mono`}
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">
                Provinsi *
              </label>
              <select
                value={province}
                onChange={(e) => handleProvinceChange(e.target.value)}
                className={FIELD_CLASS}
              >
                {provinceOptions.map((pName) => (
                  <option key={pName} value={pName}>
                    {pName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">
                Kota / Kabupaten *
              </label>
              <select
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  setAreaId(undefined);
                }}
                className={FIELD_CLASS}
              >
                {cityOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">
                Kecamatan *
              </label>
              <input
                type="text"
                required
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="Contoh: Kebayoran Baru"
                className={FIELD_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">
                Kelurahan / Desa *
              </label>
              <input
                type="text"
                required
                value={subDistrict}
                onChange={(e) => setSubDistrict(e.target.value)}
                placeholder="Contoh: Senopati"
                className={FIELD_CLASS}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">
              Alamat Lengkap (Jalan, No. Rumah, RT/RW) *
            </label>
            <textarea
              required
              rows={2}
              value={streetAddress}
              onChange={(e) => setStreetAddress(e.target.value)}
              placeholder="Contoh: Jl. Senopati Raya No. 48, RT 04/RW 02"
              className="w-full rounded-xl border border-ink/15 bg-wall px-3.5 py-2.5 text-sm text-ink placeholder:text-muted transition-all focus:border-gold-deep focus:outline-none focus:ring-2 focus:ring-gold/25"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">
                Kode Pos (5 Digit) *
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={5}
                required
                value={postalCode}
                onChange={(e) => {
                  setPostalCode(e.target.value.replace(/\D/g, ""));
                  setAreaId(undefined);
                }}
                placeholder="12190"
                className={`${FIELD_CLASS} font-mono`}
              />
            </div>

            <div>
              <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">
                Patokan Kurir (Opsional)
              </label>
              <input
                type="text"
                value={courierNote}
                onChange={(e) => setCourierNote(e.target.value)}
                placeholder="Pagar hitam, titip ke satpam"
                className={FIELD_CLASS}
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs text-ink">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="h-4 w-4 accent-gold-deep"
            />
            <span>Jadikan sebagai alamat pengiriman utama</span>
          </label>

          <div className="flex items-center justify-end gap-2 border-t border-dashed border-ink/15 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="h-11 rounded-full border border-ink/15 bg-wall px-5 font-mono text-xs uppercase tracking-wider text-muted transition-colors hover:text-ink"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-11 rounded-full bg-ink px-6 font-mono text-xs font-semibold uppercase tracking-wider text-gold-light transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {saving ? "Menyimpan..." : "Simpan Alamat"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
