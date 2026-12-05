"use client";

import Link from "next/link";
import { useState } from "react";
import { AddressFormModal } from "@/components/member/address-form-modal";
import { MemberAuthPanel } from "@/components/member/member-auth-panel";
import { MemberVouchersPanel } from "@/components/member/member-vouchers-panel";
import { StorefrontHeader } from "@/components/shared/storefront-header";
import {
  useMember,
  useMemberOrders,
  useMembershipTiers,
} from "@/hooks/use-member";
import { formatPrice } from "@/lib/format";
import { isValidIndonesianPhone } from "@/lib/order-builder";
import type { SavedAddress } from "@/types/member";

type PortalTab = "vouchers" | "addresses" | "orders" | "profile";

export function AccountPortalView() {
  const {
    mounted,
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
  const [activeTab, setActiveTab] = useState<PortalTab>("vouchers");
  const { data: orders = [], isLoading: loadingOrders } = useMemberOrders(
    isAuthenticated && (activeTab === "orders" || activeTab === "vouchers"),
  );

  // Address modal state
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<SavedAddress | null>(
    null,
  );
  const [addressNotice, setAddressNotice] = useState<string | null>(null);

  // Profile form state
  const [profileName, setProfileName] = useState<string | null>(null);
  const [profilePhone, setProfilePhone] = useState<string | null>(null);
  const [profileOptIn, setProfileOptIn] = useState<boolean | null>(null);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  // Tier progress calculation
  const spend = customer?.total_spend ?? 0;
  const currentTierName = customer?.membership_tier ?? "Silver";
  let nextTierLabel = "Tier Tertinggi";
  let remainingSpend = 0;
  let progressPercent = 100;

  if (tiers.length > 0) {
    const idx = tiers.findIndex(
      (t) => t.name.toLowerCase() === currentTierName.toLowerCase(),
    );
    if (idx !== -1 && idx < tiers.length - 1) {
      const next = tiers[idx + 1];
      const prevMin = tiers[idx].min_spend;
      const span = Math.max(1, next.min_spend - prevMin);
      nextTierLabel = next.name;
      remainingSpend = Math.max(0, next.min_spend - spend);
      progressPercent = Math.min(
        100,
        Math.max(0, Math.round(((spend - prevMin) / span) * 100)),
      );
    }
  } else if (currentTierName === "Silver") {
    nextTierLabel = "Gold";
    remainingSpend = Math.max(0, 500000 - spend);
    progressPercent = Math.min(100, Math.round((spend / 500000) * 100));
  } else if (currentTierName === "Gold") {
    nextTierLabel = "VIP Platinum";
    remainingSpend = Math.max(0, 1500000 - spend);
    progressPercent = Math.min(
      100,
      Math.max(0, Math.round(((spend - 500000) / 1000000) * 100)),
    );
  }

  const handleSaveAddress = async (payload: Omit<SavedAddress, "id">) => {
    if (editingAddress) {
      await updateAddress(editingAddress.id, payload);
      setAddressNotice("Alamat pengiriman berhasil diperbarui.");
    } else {
      await addAddress(payload);
      setAddressNotice("Alamat baru berhasil disimpan ke Buku Alamat.");
    }
  };

  const handleDeleteAddress = async (addressId: string) => {
    await deleteAddress(addressId);
    setAddressNotice("Alamat telah dihapus dari Buku Alamat.");
  };

  const handleSetDefault = async (addressId: string) => {
    await setDefaultAddress(addressId);
    setAddressNotice("Alamat utama berhasil diperbarui.");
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
      setProfileMsg("Profil member berhasil diperbarui.");
    } catch (err) {
      setProfileMsg(
        err instanceof Error ? err.message : "Gagal memperbarui profil.",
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

  return (
    <div className="min-h-screen w-full pb-16">
      <StorefrontHeader showCategories={false} />

      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:py-8 md:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted transition-colors hover:text-ink"
          >
            <span>&larr;</span>
            <span>Kembali ke Katalog</span>
          </Link>
          <span className="font-mono text-xs uppercase tracking-widest text-muted">
            Malega Membership Portal
          </span>
        </div>

        {!mounted ? (
          <div className="rounded-3xl border border-[#dcd6cb] bg-wall-highlight/80 p-12 text-center font-mono text-xs uppercase tracking-widest text-muted">
            Memuat Portal Member...
          </div>
        ) : !isAuthenticated || !customer ? (
          <div className="mx-auto max-w-xl rounded-3xl border border-gold-deep/35 bg-wall-highlight/90 p-6 shadow-lg sm:p-8">
            <MemberAuthPanel />
          </div>
        ) : (
          <div className="space-y-6">
            {/* 1. Member Loyalty Card Header */}
            <section className="rounded-3xl border border-gold-deep/40 bg-ink p-6 text-wall shadow-lg sm:p-7">
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="rounded-full bg-gold px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                      {customer.membership_tier} Member
                    </span>
                    <span className="font-mono text-xs text-wall/65">
                      {customer.email}
                    </span>
                  </div>
                  <h1 className="font-serif text-3xl tracking-tight text-wall sm:text-4xl">
                    Selamat datang, {customer.name}
                  </h1>
                  <p className="text-xs text-wall/75 sm:text-sm">
                    {remainingSpend > 0
                      ? `Belanja ${formatPrice(remainingSpend, "IDR")} lagi untuk naik ke tier ${nextTierLabel} dan membuka diskon lebih besar.`
                      : "Anda berada pada tier keanggotaan tertinggi dengan akses seluruh privilege eksklusif."}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="rounded-2xl border border-white/15 bg-white/5 px-4 py-2.5">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-wall/60">
                      Total Pesanan
                    </p>
                    <p className="mt-0.5 font-mono text-lg font-semibold text-gold-light">
                      {customer.total_orders} Order
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/15 bg-white/5 px-4 py-2.5">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-wall/60">
                      Akumulasi Belanja
                    </p>
                    <p className="mt-0.5 font-mono text-lg font-semibold text-gold-light">
                      {formatPrice(customer.total_spend, "IDR")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={logout}
                    className="h-11 rounded-full border border-white/25 px-4 font-mono text-xs uppercase tracking-wider text-wall/85 transition-colors hover:border-gold hover:text-gold-light"
                  >
                    Keluar
                  </button>
                </div>
              </div>

              <div className="mt-5">
                <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-wall/65">
                  <span>Progress Tier: {customer.membership_tier}</span>
                  <span>
                    {remainingSpend > 0
                      ? `Menuju ${nextTierLabel} (${progressPercent}%)`
                      : "Maksimal (100%)"}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-gold transition-all duration-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            </section>

            {/* 2. Portal Navigation Tabs */}
            <nav
              aria-label="Member portal sections"
              className="grid grid-cols-2 gap-1.5 rounded-2xl border border-ink/12 bg-wall-highlight/90 p-1.5 sm:grid-cols-4 sm:rounded-full"
            >
              {(
                [
                  { id: "vouchers", label: "Voucher & Tier" },
                  {
                    id: "addresses",
                    label: `Buku Alamat (${customer.saved_addresses.length})`,
                  },
                  {
                    id: "orders",
                    label: `Pesanan (${customer.total_orders})`,
                  },
                  { id: "profile", label: "Profil & Akun" },
                ] as Array<{ id: PortalTab; label: string }>
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`h-10 rounded-xl font-mono text-[11px] uppercase tracking-wider transition-all sm:rounded-full sm:text-xs ${
                      active
                        ? "bg-ink font-semibold text-gold-light shadow-xs"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>

            {/* 3. Tab Panels */}
            <section className="rounded-3xl border border-[#dcd6cb] bg-wall-highlight/85 p-5 sm:p-6">
              {activeTab === "vouchers" && <MemberVouchersPanel />}

              {activeTab === "addresses" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-ink/15 pb-3">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold-deep">
                        Checkout Otomatis
                      </span>
                      <h2 className="font-serif text-2xl text-ink">
                        Buku Alamat Pengiriman
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAddress(null);
                        setAddressModalOpen(true);
                      }}
                      className="h-10 rounded-full bg-ink px-5 font-mono text-xs font-semibold uppercase tracking-wider text-gold-light transition-opacity hover:opacity-90"
                    >
                      + Tambah Alamat Baru
                    </button>
                  </div>

                  {addressNotice && (
                    <div className="rounded-2xl border border-gold-deep/35 bg-gold-soft px-4 py-2.5 text-xs text-ink">
                      {addressNotice}
                    </div>
                  )}

                  {customer.saved_addresses.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-ink/20 bg-wall/70 p-8 text-center">
                      <p className="font-serif text-xl text-ink">
                        Belum ada alamat tersimpan
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        Simpan alamat rumah atau kantor Anda agar proses
                        checkout cukup 1 klik tanpa mengisi ulang.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingAddress(null);
                          setAddressModalOpen(true);
                        }}
                        className="mt-4 inline-flex h-10 items-center rounded-full bg-ink px-5 font-mono text-xs font-semibold text-gold-light"
                      >
                        Simpan Alamat Pertama
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      {customer.saved_addresses.map((addr) => (
                        <div
                          key={addr.id}
                          className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 ${
                            addr.isDefault
                              ? "border-gold-deep bg-gold-soft/55"
                              : "border-ink/15 bg-wall"
                          }`}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="rounded-full bg-ink/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink">
                                {addr.label}
                              </span>
                              {addr.isDefault && (
                                <span className="rounded-full bg-ink px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-gold-light">
                                  Alamat Utama
                                </span>
                              )}
                            </div>

                            <p className="pt-1 font-serif text-xl text-ink">
                              {addr.recipientName}
                            </p>
                            <p className="font-mono text-xs text-muted">
                              {addr.phone}
                            </p>
                            <p className="text-xs leading-relaxed text-ink/90">
                              {addr.streetAddress}
                              {addr.subDistrict ? `, Kel. ${addr.subDistrict}` : ""}
                              {addr.district ? `, Kec. ${addr.district}` : ""}
                            </p>
                            <p className="font-mono text-[11px] text-muted">
                              {addr.city}, {addr.province} {addr.postalCode}
                            </p>
                            {addr.courierNote && (
                              <p className="text-[11px] italic text-muted">
                                Catatan: {addr.courierNote}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 border-t border-dashed border-ink/12 pt-3">
                            {!addr.isDefault && (
                              <button
                                type="button"
                                onClick={() => handleSetDefault(addr.id)}
                                className="rounded-full border border-gold-deep/45 bg-wall-highlight px-3 py-1 font-mono text-[11px] text-ink transition-colors hover:bg-gold-soft"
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
                              className="rounded-full border border-ink/15 bg-wall-highlight px-3 py-1 font-mono text-[11px] text-ink transition-colors hover:bg-gold-soft"
                            >
                              Ubah
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAddress(addr.id)}
                              className="rounded-full border border-red-800/20 px-3 py-1 font-mono text-[11px] text-red-900 transition-colors hover:bg-red-50"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === "orders" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-ink/15 pb-3">
                    <div>
                      <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold-deep">
                        Sinkronisasi CRM Backoffice
                      </span>
                      <h2 className="font-serif text-2xl text-ink">
                        Riwayat Pesanan Saya
                      </h2>
                    </div>
                    <Link
                      href="/orders"
                      className="font-mono text-xs text-gold-deep hover:underline"
                    >
                      Buka Halaman Lacak Resi &rarr;
                    </Link>
                  </div>

                  {loadingOrders ? (
                    <div className="rounded-2xl border border-ink/10 bg-wall/70 p-8 text-center font-mono text-xs text-muted">
                      Mengambil riwayat pesanan...
                    </div>
                  ) : orders.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-ink/20 bg-wall/70 p-8 text-center">
                      <p className="font-serif text-xl text-ink">
                        Belum ada pesanan tercatat
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        Pesanan yang dibuat menggunakan akun atau email ini akan
                        otomatis muncul di sini.
                      </p>
                      <Link
                        href="/"
                        className="mt-4 inline-flex h-10 items-center rounded-full bg-ink px-5 font-mono text-xs font-semibold text-gold-light"
                      >
                        Jelajahi Koleksi
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {orders.map((order) => (
                        <div
                          key={order.id}
                          className="rounded-2xl border border-ink/15 bg-wall p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-ink/12 pb-3">
                            <div>
                              <p className="font-mono text-sm font-semibold text-ink">
                                #{order.order_number}
                              </p>
                              <p className="font-mono text-[11px] text-muted">
                                {order.created_at}
                              </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-full bg-gold-soft px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                                {order.status_label}
                              </span>
                              <span className="font-mono text-sm font-semibold text-ink">
                                {order.formatted_total ||
                                  formatPrice(order.total_amount, "IDR")}
                              </span>
                            </div>
                          </div>

                          <ul className="mt-3 space-y-1 text-xs text-ink/85">
                            {order.items.map((item) => (
                              <li
                                key={item.id}
                                className="flex items-center justify-between gap-2"
                              >
                                <span className="truncate">
                                  {item.product_name}
                                  {item.title ? ` (${item.title})` : ""} ×{" "}
                                  {item.quantity}
                                </span>
                                <span className="shrink-0 font-mono text-muted">
                                  {formatPrice(item.subtotal, "IDR")}
                                </span>
                              </li>
                            ))}
                          </ul>

                          <div className="mt-3 flex flex-wrap items-center justify-end gap-2 border-t border-dashed border-ink/12 pt-3">
                            {order.payment?.status === "pending" &&
                              order.payment?.payment_url && (
                                <a
                                  href={order.payment.payment_url}
                                  className="rounded-full bg-gold px-4 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-ink transition-opacity hover:opacity-90"
                                >
                                  Lanjutkan Pembayaran
                                </a>
                              )}
                            <Link
                              href={`/orders/${encodeURIComponent(order.order_number)}`}
                              className="rounded-full bg-ink px-4 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-gold-light transition-opacity hover:opacity-90"
                            >
                              Detail &amp; Lacak &rarr;
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === "profile" && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <form
                    onSubmit={handleSaveProfile}
                    className="space-y-4 rounded-2xl border border-ink/15 bg-wall p-5"
                  >
                    <div className="border-b border-dashed border-ink/15 pb-3">
                      <span className="font-mono text-[10px] uppercase tracking-widest text-gold-deep">
                        Informasi Anggota
                      </span>
                      <h3 className="font-serif text-2xl text-ink">
                        Profil &amp; Preferensi
                      </h3>
                    </div>

                    {profileMsg && (
                      <div className="rounded-xl border border-gold-deep/35 bg-gold-soft px-3.5 py-2 text-xs text-ink">
                        {profileMsg}
                      </div>
                    )}

                    {!customer.phone && (
                      <div className="rounded-xl border border-gold-deep/35 bg-gold-soft px-3.5 py-2.5 text-xs text-ink">
                        Anda masuk menggunakan Google. Lengkapi nomor WhatsApp
                        Anda agar notifikasi pengiriman &amp; resi lebih mudah.
                      </div>
                    )}

                    <div>
                      <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">
                        Email Terdaftar
                      </label>
                      <input
                        type="email"
                        disabled
                        value={customer.email}
                        className="h-11 w-full cursor-not-allowed rounded-xl border border-ink/10 bg-wall-highlight/60 px-3.5 text-sm text-muted"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">
                        Nama Lengkap *
                      </label>
                      <input
                        type="text"
                        required
                        value={profileName ?? customer.name}
                        onChange={(e) => setProfileName(e.target.value)}
                        className="h-11 w-full rounded-xl border border-ink/15 bg-wall-highlight px-3.5 text-sm text-ink focus:border-gold-deep focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">
                        No. WhatsApp *
                      </label>
                      <input
                        type="tel"
                        required
                        value={profilePhone ?? customer.phone}
                        onChange={(e) => setProfilePhone(e.target.value)}
                        placeholder="081234567890"
                        className="h-11 w-full rounded-xl border border-ink/15 bg-wall-highlight px-3.5 font-mono text-sm text-ink focus:border-gold-deep focus:outline-none"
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
                      <span>
                        Terima email rilis koleksi baru &amp; penawaran voucher
                        eksklusif
                      </span>
                    </label>

                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="h-11 rounded-full bg-ink px-6 font-mono text-xs font-semibold uppercase tracking-wider text-gold-light transition-opacity hover:opacity-90 disabled:opacity-60"
                    >
                      {savingProfile ? "Menyimpan..." : "Simpan Perubahan"}
                    </button>
                  </form>

                  <form
                    onSubmit={handleSavePassword}
                    className="space-y-4 rounded-2xl border border-ink/15 bg-wall p-5"
                  >
                    <div className="border-b border-dashed border-ink/15 pb-3">
                      <span className="font-mono text-[10px] uppercase tracking-widest text-gold-deep">
                        Keamanan Akun
                      </span>
                      <h3 className="font-serif text-2xl text-ink">
                        {customer.has_password === false
                          ? "Buat Kata Sandi Login Manual"
                          : "Ubah Kata Sandi"}
                      </h3>
                    </div>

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
                        <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">
                          Kata Sandi Saat Ini *
                        </label>
                        <input
                          type="password"
                          required
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="••••••••"
                          className="h-11 w-full rounded-xl border border-ink/15 bg-wall-highlight px-3.5 text-sm text-ink focus:border-gold-deep focus:outline-none"
                        />
                      </div>
                    )}

                    <div>
                      <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">
                        Kata Sandi Baru (Min. 8 Karakter) *
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimal 8 karakter"
                        className="h-11 w-full rounded-xl border border-ink/15 bg-wall-highlight px-3.5 text-sm text-ink focus:border-gold-deep focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block font-mono text-[11px] uppercase tracking-wider text-muted">
                        Konfirmasi Kata Sandi Baru *
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Ulangi kata sandi baru"
                        className="h-11 w-full rounded-xl border border-ink/15 bg-wall-highlight px-3.5 text-sm text-ink focus:border-gold-deep focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={savingPassword}
                      className="h-11 rounded-full bg-ink px-6 font-mono text-xs font-semibold uppercase tracking-wider text-gold-light transition-opacity hover:opacity-90 disabled:opacity-60"
                    >
                      {savingPassword
                        ? "Memperbarui..."
                        : "Perbarui Kata Sandi"}
                    </button>
                  </form>
                </div>
              )}
            </section>
          </div>
        )}
      </main>

      <AddressFormModal
        isOpen={addressModalOpen}
        onClose={() => setAddressModalOpen(false)}
        editingAddress={editingAddress}
        defaultRecipientName={customer?.name ?? ""}
        defaultPhone={customer?.phone ?? ""}
        onSave={handleSaveAddress}
      />
    </div>
  );
}
