"use client";

import Link from "next/link";
import { useState } from "react";
import { AddressFormModal } from "@/components/member/address-form-modal";
import type { PortalTab } from "@/components/member/desktop/desktop-account-portal";
import { MemberAuthPanel } from "@/components/member/member-auth-panel";
import {
  useMember,
  useMemberOrders,
  useMembershipTiers,
  usePublicVouchers,
} from "@/hooks/use-member";
import { formatPrice } from "@/lib/format";
import { computeTierProgress } from "@/lib/member-helpers";
import { isValidIndonesianPhone } from "@/lib/order-builder";
import type { SavedAddress } from "@/types/member";

const MOBILE_INPUT_CLASS =
  "h-12 w-full rounded-2xl border border-ink/15 bg-wall px-4 text-base text-ink placeholder:text-muted transition-all focus:border-gold-deep focus:outline-none focus:ring-2 focus:ring-gold/25";

export function MobileAccountPortal() {
  const {
    customer,
    isAuthenticated,
    logout,
    updateProfile,
    updatePassword,
    addAddress,
    updateAddress,
    deleteAddress,
    setDefaultAddress,
  } = useMember();

  const { data: tiers = [] } = useMembershipTiers();
  const { data: vouchers = [], isLoading: loadingVouchers } =
    usePublicVouchers();
  const [activeTab, setActiveTab] = useState<PortalTab>("vouchers");
  const { data: orders = [], isLoading: loadingOrders } = useMemberOrders(
    isAuthenticated && activeTab === "orders",
  );

  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<SavedAddress | null>(
    null,
  );
  const [addressNotice, setAddressNotice] = useState<string | null>(null);

  const [profileName, setProfileName] = useState<string | null>(null);
  const [profilePhone, setProfilePhone] = useState<string | null>(null);
  const [profileOptIn, setProfileOptIn] = useState<boolean | null>(null);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  const tierProgress = computeTierProgress(
    customer?.total_spend ?? 0,
    customer?.membership_tier ?? "Silver",
    tiers,
  );

  const handleCopy = (code: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1600);
  };

  const handleSaveAddress = async (payload: Omit<SavedAddress, "id">) => {
    if (editingAddress) {
      await updateAddress(editingAddress.id, payload);
      setAddressNotice("Alamat berhasil diperbarui.");
    } else {
      await addAddress(payload);
      setAddressNotice("Alamat baru tersimpan.");
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    const resolvedName = (profileName ?? customer?.name ?? "").trim();
    const resolvedPhone = (profilePhone ?? customer?.phone ?? "").trim();
    const resolvedOptIn =
      profileOptIn !== null ? profileOptIn : Boolean(customer?.marketing_opt_in);

    if (!resolvedName) {
      setProfileMsg("Nama lengkap wajib diisi.");
      return;
    }
    if (!isValidIndonesianPhone(resolvedPhone)) {
      setProfileMsg("Format nomor HP / WhatsApp Indonesia tidak valid.");
      return;
    }

    setSavingProfile(true);
    try {
      await updateProfile({
        name: resolvedName,
        phone: resolvedPhone,
        marketing_opt_in: resolvedOptIn,
      });
      setProfileMsg("Profil member berhasil disimpan.");
    } catch (err) {
      setProfileMsg(
        err instanceof Error ? err.message : "Gagal menyimpan profil.",
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);
    setPasswordError(null);

    if (newPassword.length < 8) {
      setPasswordError("Kata sandi baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Konfirmasi kata sandi baru tidak cocok.");
      return;
    }

    setSavingPassword(true);
    try {
      const msg = await updatePassword({
        currentPassword: currentPassword || undefined,
        password: newPassword,
        passwordConfirmation: confirmPassword,
      });
      setPasswordMsg(msg);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setPasswordError(
        err instanceof Error ? err.message : "Gagal memperbarui kata sandi.",
      );
    } finally {
      setSavingPassword(false);
    }
  };

  if (!isAuthenticated || !customer) {
    return (
      <main className="mx-auto w-full max-w-md px-4 pb-16 pt-4">
        <div className="mb-4 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-ink/12 bg-wall-highlight/90 px-3.5 font-mono text-[11px] uppercase tracking-wider text-ink"
          >
            <span>&larr;</span>
            <span>Katalog</span>
          </Link>
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-gold-deep">
            Malega Member Pass
          </span>
        </div>

        <div className="rounded-[26px] border border-gold-deep/35 bg-wall-highlight/95 p-5 shadow-md">
          <MemberAuthPanel compact />
        </div>
      </main>
    );
  }

  const initialLetter =
    customer.name.trim().charAt(0).toUpperCase() || "M";

  return (
    <>
      <main className="mx-auto w-full max-w-lg space-y-5 px-4 pb-28 pt-3.5">
        {/* Top Compact Mobile Utility Row */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-ink/12 bg-wall-highlight/90 px-3 font-mono text-[10px] uppercase tracking-wider text-ink"
          >
            <span>&larr;</span>
            <span>Katalog</span>
          </Link>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
            Atelier Pass
          </span>
        </div>

        {/* Sleek Digital Member Pass Card */}
        <section
          aria-label="Kartu Member Malega"
          className="relative overflow-hidden rounded-[26px] border border-gold-deep/45 bg-ink p-5 text-wall shadow-[0_18px_36px_-18px_rgba(22,22,20,0.65)]"
        >
          {/* Subtle Ambient Gold Accent */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-14 -right-14 h-36 w-36 rounded-full bg-gold/20 blur-2xl"
          />

          <div className="relative flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-gold/50 bg-gold/15 font-serif text-xl text-gold-light">
                {initialLetter}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-gold px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink">
                    {customer.membership_tier}
                  </span>
                </div>
                <h1 className="mt-1 truncate font-serif text-[25px] leading-tight text-wall">
                  {customer.name}
                </h1>
                <p className="truncate font-mono text-[11px] text-wall/60">
                  {customer.email}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={logout}
              aria-label="Keluar dari akun member"
              className="shrink-0 rounded-full border border-white/20 bg-white/5 px-3 py-1.5 font-mono text-[10px] uppercase tracking-wider text-wall/85 active:scale-95"
            >
              Keluar
            </button>
          </div>

          {/* Compact Dual Stats Strip */}
          <div className="relative mt-4 grid grid-cols-2 divide-x divide-dashed divide-white/15 rounded-2xl border border-white/12 bg-white/5 px-3 py-2.5">
            <div className="pr-3">
              <p className="font-mono text-[9px] uppercase tracking-widest text-wall/55">
                Pesanan
              </p>
              <p className="mt-0.5 font-mono text-sm font-semibold text-gold-light">
                {customer.total_orders} Order
              </p>
            </div>
            <div className="pl-3">
              <p className="font-mono text-[9px] uppercase tracking-widest text-wall/55">
                Total Belanja
              </p>
              <p className="mt-0.5 font-mono text-sm font-semibold text-gold-light">
                {formatPrice(customer.total_spend, "IDR")}
              </p>
            </div>
          </div>

          {/* Compact Tier Progress */}
          <div className="relative mt-3.5">
            <div className="mb-1.5 flex items-center justify-between gap-2 font-mono text-[10px] text-wall/70">
              <span>
                {tierProgress.remainingSpend > 0
                  ? `${formatPrice(tierProgress.remainingSpend, "IDR")} lagi ke ${tierProgress.nextTierLabel}`
                  : "Tier Tertinggi Aktif"}
              </span>
              <span className="text-gold-light">
                {tierProgress.progressPercent}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-gold transition-all duration-500"
                style={{ width: `${tierProgress.progressPercent}%` }}
              />
            </div>
          </div>
        </section>

        {/* Horizontal Quick Actions Pill Strip */}
        <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => {
              setEditingAddress(null);
              setAddressModalOpen(true);
            }}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-gold-deep/45 bg-gold-soft px-3.5 font-mono text-[11px] font-semibold text-ink active:scale-95"
          >
            <span>+ Alamat Baru</span>
          </button>
          <Link
            href="/orders"
            className="inline-flex h-9 shrink-0 items-center rounded-full border border-ink/15 bg-wall-highlight px-3.5 font-mono text-[11px] text-ink"
          >
            Lacak Resi
          </Link>
          <Link
            href="/bag"
            className="inline-flex h-9 shrink-0 items-center rounded-full border border-ink/15 bg-wall-highlight px-3.5 font-mono text-[11px] text-ink"
          >
            Buka Bag
          </Link>
          <Link
            href="/"
            className="inline-flex h-9 shrink-0 items-center rounded-full border border-ink/15 bg-wall-highlight px-3.5 font-mono text-[11px] text-ink"
          >
            Jelajahi Rail
          </Link>
        </div>

        {/* Missing WhatsApp Reminder for Google Sign-In Users */}
        {!customer.phone && (
          <button
            type="button"
            onClick={() => setActiveTab("profile")}
            className="flex w-full items-center justify-between gap-3 rounded-2xl border border-gold-deep/45 bg-gold-soft/85 px-4 py-3 text-left"
          >
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-gold-deep">
                Lengkapi Profil Anda
              </p>
              <p className="mt-0.5 text-xs text-ink">
                Tambahkan nomor WhatsApp untuk koordinasi kurir &amp; checkout
                otomatis.
              </p>
            </div>
            <span className="shrink-0 font-mono text-xs font-semibold text-ink">
              Isi &rarr;
            </span>
          </button>
        )}

        {/* TAB 1: VOUCHERS & TIERS */}
        {activeTab === "vouchers" && (
          <section className="space-y-5">
            <div className="flex items-baseline justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold-deep">
                  Privilege Kupon
                </p>
                <h2 className="font-serif text-[26px] leading-tight text-ink">
                  Voucher Member
                </h2>
              </div>
              <span className="font-mono text-[11px] text-muted">
                {vouchers.length} Kupon
              </span>
            </div>

            {loadingVouchers ? (
              <div className="rounded-2xl border border-ink/10 bg-wall-highlight/80 p-6 text-center font-mono text-xs text-muted">
                Memuat daftar voucher...
              </div>
            ) : vouchers.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-ink/15 bg-wall-highlight/70 p-6 text-center text-xs text-muted">
                Belum ada voucher aktif saat ini.
              </div>
            ) : (
              <div className="space-y-3">
                {vouchers.map((v) => (
                  <article
                    key={v.code}
                    className={`rounded-[22px] border p-4 transition-all ${
                      v.eligible
                        ? "border-[#dcd6cb] bg-wall-highlight/95 shadow-xs"
                        : "border-dashed border-ink/15 bg-wall/75 opacity-85"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-ink px-3 py-1 font-mono text-[11px] font-semibold tracking-wider text-gold-light">
                        {v.code}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {v.is_member_only && (
                          <span className="rounded-full border border-gold-deep/40 bg-gold-soft px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-gold-deep">
                            {v.required_tier_name
                              ? v.required_tier_name
                              : "Member"}
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider ${
                            v.eligible
                              ? "bg-emerald-900/10 text-emerald-800"
                              : "bg-ink/10 text-muted"
                          }`}
                        >
                          {v.eligible ? "Aktif" : "Terkunci"}
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 flex items-baseline justify-between gap-2">
                      <h3 className="font-serif text-xl leading-snug text-ink">
                        {v.title}
                      </h3>
                      <span className="shrink-0 font-mono text-xs font-semibold text-gold-deep">
                        {v.formatted_discount}
                      </span>
                    </div>

                    {v.description && (
                      <p className="mt-1 text-xs leading-relaxed text-muted">
                        {v.description}
                      </p>
                    )}

                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[10px] text-muted">
                      <span>
                        Min.{" "}
                        {v.min_spend > 0
                          ? formatPrice(v.min_spend, "IDR")
                          : "Tanpa minimal"}
                      </span>
                      {v.max_discount ? (
                        <span>
                          Maks. {formatPrice(v.max_discount, "IDR")}
                        </span>
                      ) : null}
                    </div>

                    {!v.eligible && v.ineligible_reason && (
                      <p className="mt-2 rounded-xl bg-ink/5 px-3 py-1.5 text-[11px] text-ink/80">
                        {v.ineligible_reason}
                      </p>
                    )}

                    <div className="mt-3 flex items-center gap-2 border-t border-dashed border-ink/12 pt-3">
                      <button
                        type="button"
                        onClick={() => handleCopy(v.code)}
                        className="h-9 flex-1 rounded-full border border-ink/15 bg-wall font-mono text-[11px] text-ink active:scale-[0.98]"
                      >
                        {copiedCode === v.code ? "Tersalin ✓" : "Salin Kode"}
                      </button>
                      <Link
                        href={`/checkout?promo=${encodeURIComponent(v.code)}`}
                        className="flex h-9 flex-1 items-center justify-center rounded-full bg-ink font-mono text-[11px] font-semibold text-gold-light active:scale-[0.98]"
                      >
                        Pakai &rarr;
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {/* Swipeable Horizontal Tier Benefit Cards */}
            {tiers.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <div className="flex items-baseline justify-between">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold-deep">
                      Level Loyalitas
                    </p>
                    <h3 className="font-serif text-2xl text-ink">
                      Benefit Setiap Tier
                    </h3>
                  </div>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-muted">
                    Geser &rarr;
                  </span>
                </div>

                <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {tiers.map((tier) => {
                    const isCurrent =
                      customer.membership_tier.toLowerCase() ===
                      tier.name.toLowerCase();
                    return (
                      <div
                        key={tier.id}
                        className={`flex w-[86%] max-w-[360px] shrink-0 snap-start flex-col justify-between rounded-[22px] border p-4.5 transition-shadow ${
                          isCurrent
                            ? "border-[1.5px] border-gold-deep bg-gold-soft/80 shadow-xs"
                            : "border-[#dcd6cb] bg-wall-highlight/95"
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-gold-deep">
                              {tier.badge_text || tier.name}
                            </span>
                            {isCurrent && (
                              <span className="rounded-full bg-ink px-2 py-0.5 font-mono text-[9px] text-gold-light">
                                Aktif
                              </span>
                            )}
                          </div>
                          <p className="mt-1 font-serif text-2xl text-ink">
                            {tier.discount_label || tier.name}
                          </p>
                          <p className="font-mono text-[10px] text-muted">
                            Min. belanja: {tier.formatted_min_spend}
                          </p>
                          {tier.perks?.length > 0 && (
                            <ul className="mt-3 space-y-1.5 border-t border-dashed border-ink/12 pt-2.5 text-xs text-ink/85">
                              {tier.perks.map((perk, idx) => (
                                <li
                                  key={idx}
                                  className="flex items-start gap-2"
                                >
                                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-deep" />
                                  <span>{perk.title}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                        {tier.voucher && (
                          <div className="mt-3 flex items-center justify-between rounded-xl border border-ink/10 bg-wall px-3 py-2 font-mono text-[10px]">
                            <span className="text-muted">Kode Tier</span>
                            <span className="font-semibold text-ink">
                              {tier.voucher.code}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <div aria-hidden="true" className="w-1 shrink-0" />
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB 2: SAVED ADDRESSES */}
        {activeTab === "addresses" && (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold-deep">
                  Checkout 1-Klik
                </p>
                <h2 className="font-serif text-[26px] leading-tight text-ink">
                  Buku Alamat
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditingAddress(null);
                  setAddressModalOpen(true);
                }}
                className="h-9 rounded-full bg-ink px-4 font-mono text-[11px] font-semibold text-gold-light active:scale-95"
              >
                + Tambah
              </button>
            </div>

            {addressNotice && (
              <div className="rounded-2xl border border-gold-deep/35 bg-gold-soft px-4 py-2.5 text-xs text-ink">
                {addressNotice}
              </div>
            )}

            {customer.saved_addresses.length === 0 ? (
              <div className="rounded-[22px] border border-dashed border-ink/20 bg-wall-highlight/80 p-7 text-center">
                <p className="font-serif text-xl text-ink">
                  Belum ada alamat tersimpan
                </p>
                <p className="mt-1 text-xs text-muted">
                  Simpan alamat agar checkout lebih cepat tanpa ketik ulang.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingAddress(null);
                    setAddressModalOpen(true);
                  }}
                  className="mt-4 inline-flex h-11 items-center rounded-full bg-ink px-6 font-mono text-xs font-semibold text-gold-light"
                >
                  + Simpan Alamat Pertama
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {customer.saved_addresses.map((addr) => (
                  <article
                    key={addr.id}
                    className={`rounded-[22px] border p-4 ${
                      addr.isDefault
                        ? "border-gold-deep bg-gold-soft/55"
                        : "border-[#dcd6cb] bg-wall-highlight/95"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-ink/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink">
                        {addr.label}
                      </span>
                      {addr.isDefault && (
                        <span className="rounded-full bg-ink px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-gold-light">
                          Utama
                        </span>
                      )}
                    </div>

                    <p className="mt-2 font-serif text-xl text-ink">
                      {addr.recipientName}
                    </p>
                    <p className="font-mono text-xs text-muted">{addr.phone}</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-ink/90">
                      {addr.streetAddress}
                      {addr.subDistrict ? `, Kel. ${addr.subDistrict}` : ""}
                      {addr.district ? `, Kec. ${addr.district}` : ""}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted">
                      {addr.city}, {addr.province} {addr.postalCode}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-dashed border-ink/12 pt-3">
                      {!addr.isDefault && (
                        <button
                          type="button"
                          onClick={async () => {
                            await setDefaultAddress(addr.id);
                            setAddressNotice("Alamat utama diperbarui.");
                          }}
                          className="h-8 rounded-full border border-gold-deep/45 bg-wall px-3 font-mono text-[11px] text-ink"
                        >
                          Jadikan Utama
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAddress(addr);
                          setAddressModalOpen(true);
                        }}
                        className="h-8 rounded-full border border-ink/15 bg-wall px-3 font-mono text-[11px] text-ink"
                      >
                        Ubah
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteAddress(addr.id);
                          setAddressNotice("Alamat dihapus.");
                        }}
                        className="h-8 rounded-full border border-red-800/20 px-3 font-mono text-[11px] text-red-900"
                      >
                        Hapus
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: ORDER HISTORY */}
        {activeTab === "orders" && (
          <section className="space-y-4">
            <div className="flex items-baseline justify-between">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold-deep">
                  Transaksi Saya
                </p>
                <h2 className="font-serif text-[26px] leading-tight text-ink">
                  Riwayat Pesanan
                </h2>
              </div>
              <Link
                href="/orders"
                className="font-mono text-[11px] text-gold-deep hover:underline"
              >
                Cari Resi &rarr;
              </Link>
            </div>

            {loadingOrders ? (
              <div className="rounded-2xl border border-ink/10 bg-wall-highlight/80 p-6 text-center font-mono text-xs text-muted">
                Mengambil riwayat pesanan...
              </div>
            ) : orders.length === 0 ? (
              <div className="rounded-[22px] border border-dashed border-ink/20 bg-wall-highlight/80 p-7 text-center">
                <p className="font-serif text-xl text-ink">
                  Belum ada pesanan tercatat
                </p>
                <p className="mt-1 text-xs text-muted">
                  Pesanan yang dibuat dengan akun ini akan tampil otomatis di
                  sini.
                </p>
                <Link
                  href="/"
                  className="mt-4 inline-flex h-11 items-center rounded-full bg-ink px-6 font-mono text-xs font-semibold text-gold-light"
                >
                  Belanja Sekarang
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {orders.map((order) => (
                  <article
                    key={order.id}
                    className="rounded-[22px] border border-[#dcd6cb] bg-wall-highlight/95 p-4"
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-dashed border-ink/12 pb-2.5">
                      <div>
                        <p className="font-mono text-xs font-semibold text-ink">
                          #{order.order_number}
                        </p>
                        <p className="font-mono text-[10px] text-muted">
                          {order.created_at}
                        </p>
                      </div>
                      <span className="rounded-full bg-gold-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink">
                        {order.status_label}
                      </span>
                    </div>

                    <ul className="mt-2.5 space-y-1 text-xs text-ink/85">
                      {order.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="truncate">
                            {item.product_name} × {item.quantity}
                          </span>
                          <span className="shrink-0 font-mono text-muted">
                            {formatPrice(item.subtotal, "IDR")}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-3 flex items-center justify-between border-t border-dashed border-ink/12 pt-2.5">
                      <span className="font-mono text-xs font-semibold text-ink">
                        {order.formatted_total ||
                          formatPrice(order.total_amount, "IDR")}
                      </span>
                      <div className="flex items-center gap-2">
                        {order.payment?.status === "pending" &&
                          order.payment?.payment_url && (
                            <a
                              href={order.payment.payment_url}
                              className="rounded-full bg-gold px-3.5 py-1.5 font-mono text-[10px] font-semibold uppercase text-ink"
                            >
                              Bayar
                            </a>
                          )}
                        <Link
                          href={`/orders/${encodeURIComponent(order.order_number)}`}
                          className="rounded-full bg-ink px-3.5 py-1.5 font-mono text-[10px] font-semibold uppercase text-gold-light"
                        >
                          Lacak &rarr;
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB 4: PROFILE & SECURITY */}
        {activeTab === "profile" && (
          <section className="space-y-4">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold-deep">
                Pengaturan Akun
              </p>
              <h2 className="font-serif text-[26px] leading-tight text-ink">
                Profil &amp; Keamanan
              </h2>
            </div>

            <form
              onSubmit={handleSaveProfile}
              className="space-y-3.5 rounded-[22px] border border-[#dcd6cb] bg-wall-highlight/95 p-4"
            >
              <h3 className="font-serif text-xl text-ink">Data Pribadi</h3>

              {profileMsg && (
                <div className="rounded-xl border border-gold-deep/35 bg-gold-soft px-3.5 py-2 text-xs text-ink">
                  {profileMsg}
                </div>
              )}

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted">
                  Email
                </label>
                <input
                  type="email"
                  disabled
                  value={customer.email}
                  className="h-12 w-full cursor-not-allowed rounded-2xl border border-ink/10 bg-wall/60 px-4 text-base text-muted"
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted">
                  Nama Lengkap *
                </label>
                <input
                  type="text"
                  required
                  value={profileName ?? customer.name}
                  onChange={(e) => setProfileName(e.target.value)}
                  className={MOBILE_INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted">
                  No. WhatsApp *
                </label>
                <input
                  type="tel"
                  required
                  value={profilePhone ?? customer.phone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  placeholder="081234567890"
                  className={`${MOBILE_INPUT_CLASS} font-mono`}
                />
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-ink">
                <input
                  type="checkbox"
                  checked={
                    profileOptIn !== null
                      ? profileOptIn
                      : customer.marketing_opt_in
                  }
                  onChange={(e) => setProfileOptIn(e.target.checked)}
                  className="h-4 w-4 accent-gold-deep"
                />
                <span>Info koleksi &amp; voucher member via email</span>
              </label>

              <button
                type="submit"
                disabled={savingProfile}
                className="h-12 w-full rounded-full bg-ink font-mono text-xs font-semibold uppercase tracking-wider text-gold-light disabled:opacity-60"
              >
                {savingProfile ? "Menyimpan..." : "Simpan Profil"}
              </button>
            </form>

            <form
              onSubmit={handleSavePassword}
              className="space-y-3.5 rounded-[22px] border border-[#dcd6cb] bg-wall-highlight/95 p-4"
            >
              <h3 className="font-serif text-xl text-ink">
                {customer.has_password === false
                  ? "Buat Kata Sandi Manual"
                  : "Ubah Kata Sandi"}
              </h3>

              {passwordMsg && (
                <div className="rounded-xl border border-emerald-700/30 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-950">
                  {passwordMsg}
                </div>
              )}
              {passwordError && (
                <div className="rounded-xl border border-red-800/30 bg-red-50 px-3.5 py-2 text-xs text-red-900">
                  {passwordError}
                </div>
              )}

              {customer.has_password !== false && (
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted">
                    Kata Sandi Saat Ini *
                  </label>
                  <input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="••••••••"
                    className={MOBILE_INPUT_CLASS}
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted">
                  Kata Sandi Baru (Min. 8 Karakter) *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className={MOBILE_INPUT_CLASS}
                />
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase tracking-wider text-muted">
                  Konfirmasi Kata Sandi Baru *
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ulangi kata sandi baru"
                  className={MOBILE_INPUT_CLASS}
                />
              </div>

              <button
                type="submit"
                disabled={savingPassword}
                className="h-12 w-full rounded-full border border-ink/20 bg-wall font-mono text-xs font-semibold uppercase tracking-wider text-ink disabled:opacity-60"
              >
                {savingPassword ? "Memperbarui..." : "Perbarui Kata Sandi"}
              </button>
            </form>
          </section>
        )}
      </main>

      {/* Modern Sticky Bottom Navigation Bar for Mobile Member Portal */}
      <nav
        aria-label="Navigasi Member Mobile"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-gold-deep/25 bg-wall-highlight/95 px-2 pt-2 pb-[max(10px,env(safe-area-inset-bottom))] backdrop-blur-md"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4 gap-1">
          {(
            [
              {
                id: "vouchers",
                label: "Voucher",
                badge: vouchers.filter((v) => v.eligible).length,
                icon: (
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7">
                    <path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4V7z" />
                    <path d="M9 9h6M9 15h6" strokeLinecap="round" />
                  </svg>
                ),
              },
              {
                id: "addresses",
                label: "Alamat",
                badge: customer.saved_addresses.length,
                icon: (
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7">
                    <path d="M12 21s-6-5.2-6-10a6 6 0 1 1 12 0c0 4.8-6 10-6 10z" />
                    <circle cx="12" cy="11" r="2.2" />
                  </svg>
                ),
              },
              {
                id: "orders",
                label: "Pesanan",
                badge: customer.total_orders,
                icon: (
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7">
                    <path d="M6 7h12l1 13H5L6 7z" strokeLinejoin="round" />
                    <path d="M9 7a3 3 0 0 1 6 0" strokeLinecap="round" />
                  </svg>
                ),
              },
              {
                id: "profile",
                label: "Akun",
                badge: customer.phone ? 0 : 1,
                icon: (
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7">
                    <circle cx="12" cy="8" r="4" />
                    <path d="M5 20a7 7 0 0 1 14 0" strokeLinecap="round" />
                  </svg>
                ),
              },
            ] as Array<{
              id: PortalTab;
              label: string;
              badge: number;
              icon: React.ReactNode;
            }>
          ).map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 rounded-2xl py-1.5 transition-all active:scale-95 ${
                  active ? "bg-ink text-gold-light" : "text-muted hover:text-ink"
                }`}
              >
                <span className="relative">
                  {item.icon}
                  {item.badge > 0 && (
                    <span
                      className={`absolute -top-1 -right-2 grid h-4 min-w-4 place-items-center rounded-full px-1 font-mono text-[9px] font-semibold ${
                        active
                          ? "bg-gold text-ink"
                          : "bg-ink/15 text-ink"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </span>
                <span className="font-mono text-[10px] tracking-wide">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      <AddressFormModal
        isOpen={addressModalOpen}
        onClose={() => setAddressModalOpen(false)}
        editingAddress={editingAddress}
        defaultRecipientName={customer.name}
        defaultPhone={customer.phone}
        onSave={handleSaveAddress}
      />
    </>
  );
}
