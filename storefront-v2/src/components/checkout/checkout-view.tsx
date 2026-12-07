"use client";

import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { MemberAuthModal } from "@/components/member/member-auth-modal";
import { MemberVouchersPanel } from "@/components/member/member-vouchers-panel";
import { BiteshipAreaPicker } from "@/components/shared/biteship-area-picker";
import { HookSvg } from "@/components/shared/hook-svg";
import { StorefrontHeader } from "@/components/shared/storefront-header";
import {
  calculateCourierCost,
  COURIER_OPTIONS,
  INDONESIA_PROVINCES,
  isJabodetabek,
  PAYMENT_CHANNELS,
} from "@/data/indonesia-shipping";
import { formatPrice } from "@/lib/format";
import {
  FALLBACK_CHECKOUT_SETTINGS,
  useCheckoutSettings,
} from "@/hooks/use-checkout-settings";
import { useMember } from "@/hooks/use-member";
import { isValidIndonesianPhone } from "@/lib/order-builder";
import { orderService } from "@/services/order-service";
import { useCartStore } from "@/stores/cart-store";
import { useOrderStore } from "@/stores/order-store";
import type { SavedAddress } from "@/types/member";
import type {
  AddressLabel,
  CourierCode,
  PaymentCategory,
  PaymentChannel,
  ShippingAreaOption,
} from "@/types/order";

const emptySubscribe = () => () => {};
const ADDRESS_LABELS: AddressLabel[] = [
  "Rumah",
  "Kantor",
  "Apartemen",
  "Lainnya",
];

const FIELD_CLASS =
  "h-12 w-full rounded-2xl border border-ink/15 bg-wall px-4 text-base text-ink placeholder:text-muted transition-all focus:border-gold-deep focus:outline-none focus:ring-2 focus:ring-gold/25 sm:h-11 sm:rounded-xl sm:px-3.5 sm:text-sm";

const MONO_FIELD_CLASS =
  "h-12 w-full rounded-2xl border border-ink/15 bg-wall px-4 font-mono text-base text-ink placeholder:text-muted transition-all focus:border-gold-deep focus:outline-none focus:ring-2 focus:ring-gold/25 sm:h-11 sm:rounded-xl sm:px-3.5 sm:text-sm";

const SELECT_CLASS =
  "h-12 w-full rounded-2xl border border-ink/15 bg-wall px-3.5 text-base text-ink transition-all focus:border-gold-deep focus:outline-none focus:ring-2 focus:ring-gold/25 sm:h-11 sm:rounded-xl sm:px-3 sm:text-sm";

export function CheckoutView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialPromo = searchParams.get("promo") ?? "";

  const items = useCartStore((s) => s.items);
  const clearCart = useCartStore((s) => s.clearCart);
  const saveOrder = useOrderStore((s) => s.saveOrder);

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  // Recipient Info
  const [recipientName, setRecipientName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");

  // Indonesian Address
  const [addressLabel, setAddressLabel] = useState<AddressLabel>("Rumah");
  const [province, setProvince] = useState(INDONESIA_PROVINCES[0].name);
  const [city, setCity] = useState(INDONESIA_PROVINCES[0].cities[0]);
  const [district, setDistrict] = useState("");
  const [subDistrict, setSubDistrict] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [areaId, setAreaId] = useState<string | undefined>(undefined);
  const [streetAddress, setStreetAddress] = useState("");
  const [courierNote, setCourierNote] = useState("");

  // Courier & Add-ons
  const [courierCode, setCourierCode] = useState<CourierCode>("sicepat_best");
  const [selectedCourierId, setSelectedCourierId] = useState<string | null>(null);
  const [useInsurance, setUseInsurance] = useState(true);
  const [useGiftBox, setUseGiftBox] = useState(false);

  // Payment
  const [paymentCategory, setPaymentCategory] =
    useState<PaymentCategory>("va");
  const [paymentChannel, setPaymentChannel] =
    useState<PaymentChannel>("bca_va");
  const [selectedDuitkuCode, setSelectedDuitkuCode] = useState<string>("BC");

  // Promo & Submission
  const [promoInput, setPromoInput] = useState(initialPromo);
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [promoMsg, setPromoMsg] = useState<string | null>(null);
  const [showVoucherPicker, setShowVoucherPicker] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [selectedSavedAddressId, setSelectedSavedAddressId] = useState<
    string | null
  >(null);
  const [saveAddressOnCheckout, setSaveAddressOnCheckout] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const settings = useCheckoutSettings() ?? FALLBACK_CHECKOUT_SETTINGS;
  const { isAuthenticated, customer, addAddress } = useMember();
  const autoFilledRef = useRef(false);
  const safeItems = mounted ? items : [];
  const activeCurrency = safeItems[0]?.currency ?? "IDR";
  const totalQty = safeItems.reduce((sum, it) => sum + it.quantity, 0);
  const subtotal = safeItems.reduce(
    (sum, it) => sum + it.unitPrice * it.quantity,
    0,
  );
  const discount = appliedPromo ? discountAmount : 0;
  const afterDiscount = Math.max(0, subtotal - discount);

  const inJabodetabek = isJabodetabek(province, city);
  const effectiveCourierCode =
    courierCode === "instant_sameday" && !inJabodetabek
      ? "jne_reg"
      : courierCode;

  const cleanPostalForRates = /^\d{5}$/.test(postalCode.trim())
    ? postalCode.trim()
    : "12730";
  const weightSignature = safeItems
    .map((i) => `${i.sku}:${i.quantity}:${i.weightGrams ?? 350}`)
    .join(",");

  const { data: shippingRatesData, isFetching: fetchingShippingRates } = useQuery({
    queryKey: [
      "shipping-rates",
      areaId ?? "",
      cleanPostalForRates,
      city,
      province,
      afterDiscount,
      weightSignature,
      settings.free_shipping_threshold,
    ],
    queryFn: () =>
      orderService.getShippingRates({
        areaId,
        postalCode: cleanPostalForRates,
        city,
        province,
        subtotalAfterDiscount: afterDiscount,
        items: safeItems,
        freeShippingThreshold: settings.free_shipping_threshold,
      }),
    enabled: mounted && safeItems.length > 0,
    staleTime: 60_000,
  });

  const liveCouriers = shippingRatesData?.rates;
  const courierList = liveCouriers && liveCouriers.length > 0 ? liveCouriers : COURIER_OPTIONS;
  const selectedCourierObj =
    (selectedCourierId
      ? courierList.find((c) => (c.id ?? c.code) === selectedCourierId && !(c.jabodetabekOnly && !inJabodetabek))
      : null) ??
    courierList.find((c) => c.code === effectiveCourierCode && !(c.jabodetabekOnly && !inJabodetabek)) ??
    courierList.find((c) => !(c.jabodetabekOnly && !inJabodetabek)) ??
    courierList[0];

  const shippingCost =
    liveCouriers && liveCouriers.length > 0
      ? selectedCourierObj.baseCost
      : calculateCourierCost(effectiveCourierCode, province, afterDiscount);
  const insuranceCost =
    settings.insurance_enabled && useInsurance ? settings.insurance_fee : 0;
  const giftBoxCost =
    settings.gift_box_enabled && useGiftBox ? settings.gift_box_fee : 0;
  const codFee =
    settings.cod_enabled && selectedDuitkuCode === "COD" ? settings.cod_fee : 0;
  const serviceFee = settings.service_fee + codFee;
  const taxCost =
    settings.tax_percentage > 0
      ? Math.round((afterDiscount * settings.tax_percentage) / 100)
      : 0;
  const total =
    afterDiscount + shippingCost + insuranceCost + giftBoxCost + serviceFee + taxCost;

  const { data: livePaymentGroups } = useQuery({
    queryKey: ["payment-methods", total],
    queryFn: () => orderService.getPaymentMethods(total),
    enabled: mounted && safeItems.length > 0,
    staleTime: 120_000,
  });

  const rawPaymentGroups =
    livePaymentGroups && livePaymentGroups.length > 0
      ? livePaymentGroups
      : PAYMENT_CHANNELS.map((group) => ({
          category: group.category,
          categoryLabel: group.categoryLabel,
          channels: group.channels.map((c) => ({
            id: c.id,
            duitkuCode:
              c.id === "bca_va"
                ? "BC"
                : c.id === "mandiri_va"
                  ? "M2"
                  : c.id === "bni_va"
                    ? "B1"
                    : c.id === "bri_va"
                      ? "BR"
                      : c.id === "qris"
                        ? "QR"
                        : c.id === "gopay"
                          ? "SP"
                          : c.id === "ovo"
                            ? "OV"
                            : c.id === "dana"
                              ? "DA"
                              : c.id === "cod"
                                ? "COD"
                                : "VC",
            label: c.label,
            hint: c.hint,
            fee: 0,
          })),
        }));
  const paymentGroups = settings.cod_enabled
    ? rawPaymentGroups
    : rawPaymentGroups.filter((g) => g.category !== "cod");

  useEffect(() => {
    const code = initialPromo.trim().toUpperCase();
    if (!mounted || !code || subtotal <= 0) return;
    let active = true;
    orderService
      .validateVoucher({ code, subtotal, shippingCost })
      .then((res) => {
        if (!active) return;
        if (res.valid) {
          setAppliedPromo(code);
          setDiscountAmount(res.discountAmount);
          setPromoMsg(res.message);
        }
      });
    return () => {
      active = false;
    };
  }, [initialPromo, mounted, subtotal, shippingCost]);

  const currentProvinceObj =
    INDONESIA_PROVINCES.find((p) => p.name === province) ??
    INDONESIA_PROVINCES[0];
  const provinceOptions = INDONESIA_PROVINCES.some((p) => p.name === province)
    ? INDONESIA_PROVINCES.map((p) => p.name)
    : [province, ...INDONESIA_PROVINCES.map((p) => p.name)].filter(Boolean);
  const cityOptions = currentProvinceObj.cities.includes(city)
    ? currentProvinceObj.cities
    : [city, ...currentProvinceObj.cities].filter(Boolean);

  const handleProvinceChange = (nextProv: string) => {
    setProvince(nextProv);
    setAreaId(undefined);
    setSelectedCourierId(null);
    const found = INDONESIA_PROVINCES.find((p) => p.name === nextProv);
    const nextCity = found?.cities[0] ?? "";
    setCity(nextCity);
    if (
      courierCode === "instant_sameday" &&
      !isJabodetabek(nextProv, nextCity)
    ) {
      setCourierCode("jne_reg");
    }
  };

  const handleCityChange = (nextCity: string) => {
    setCity(nextCity);
    setAreaId(undefined);
    setSelectedCourierId(null);
    if (
      courierCode === "instant_sameday" &&
      !isJabodetabek(province, nextCity)
    ) {
      setCourierCode("jne_reg");
    }
  };

  const handleAreaSelected = (area: ShippingAreaOption) => {
    if (area.province) setProvince(area.province);
    if (area.city) setCity(area.city);
    if (area.district) setDistrict(area.district);
    if (area.sub_district) setSubDistrict(area.sub_district);
    if (area.postal_code) setPostalCode(area.postal_code);
    setAreaId(area.area_id);
    setSelectedSavedAddressId(null);
    setSelectedCourierId(null);
  };

  const handleCategoryChange = (cat: PaymentCategory) => {
    setPaymentCategory(cat);
    const group = paymentGroups.find((g) => g.category === cat);
    if (group?.channels[0]) {
      setPaymentChannel(group.channels[0].id);
      setSelectedDuitkuCode(group.channels[0].duitkuCode);
    }
  };

  const applySavedAddress = useCallback(
    (addr: SavedAddress, fallbackEmail?: string) => {
      setSelectedSavedAddressId(addr.id);
      setRecipientName(addr.recipientName);
      setPhone(addr.phone);
      if (fallbackEmail) setEmail(fallbackEmail);
      setAddressLabel(addr.label);
      if (addr.province) setProvince(addr.province);
      if (addr.city) setCity(addr.city);
      setDistrict(addr.district);
      setSubDistrict(addr.subDistrict);
      setPostalCode(addr.postalCode);
      setAreaId(addr.areaId);
      setStreetAddress(addr.streetAddress);
      setCourierNote(addr.courierNote ?? "");
      setSelectedCourierId(null);
      setSaveAddressOnCheckout(false);
      if (
        courierCode === "instant_sameday" &&
        !isJabodetabek(addr.province, addr.city)
      ) {
        setCourierCode("jne_reg");
      }
    },
    [courierCode],
  );

  useEffect(() => {
    if (!mounted || !isAuthenticated || !customer || autoFilledRef.current) {
      return;
    }
    autoFilledRef.current = true;
    const defaultAddr =
      customer.saved_addresses.find((a) => a.isDefault) ??
      customer.saved_addresses[0] ??
      null;

    queueMicrotask(() => {
      if (defaultAddr && !streetAddress.trim()) {
        applySavedAddress(defaultAddr, email.trim() || customer.email);
      } else {
        if (!recipientName.trim() && customer.name) {
          setRecipientName(customer.name);
        }
        if (!email.trim() && customer.email) {
          setEmail(customer.email);
        }
        if (!phone.trim() && customer.phone) {
          setPhone(customer.phone);
        }
      }
    });
  }, [
    mounted,
    isAuthenticated,
    customer,
    streetAddress,
    recipientName,
    email,
    phone,
    applySavedAddress,
  ]);

  const applyPromoCode = async (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    if (!code) return;
    const res = await orderService.validateVoucher({
      code,
      subtotal,
      shippingCost,
      email: email.trim() || customer?.email || undefined,
      phone: phone.trim() || customer?.phone || undefined,
    });
    if (res.valid) {
      setPromoInput(code);
      setAppliedPromo(code);
      setDiscountAmount(res.discountAmount);
      setPromoMsg(res.message);
      setShowVoucherPicker(false);
    } else {
      setAppliedPromo(null);
      setDiscountAmount(0);
      setPromoMsg(res.message);
    }
  };

  const handleApplyPromo = async () => {
    await applyPromoCode(promoInput);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!recipientName.trim()) {
      setFormError("Nama lengkap penerima wajib diisi.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setFormError("Alamat email valid wajib diisi.");
      return;
    }
    if (!isValidIndonesianPhone(phone)) {
      setFormError(
        "Nomor HP / WhatsApp harus format Indonesia yang valid (contoh: 081234567890 atau +6281234567890).",
      );
      return;
    }
    if (!district.trim() || !subDistrict.trim()) {
      setFormError("Kecamatan dan Kelurahan/Desa wajib dilengkapi.");
      return;
    }
    if (!/^\d{5}$/.test(postalCode.trim())) {
      setFormError("Kode pos harus berupa 5 digit angka (contoh: 12190).");
      return;
    }
    if (streetAddress.trim().length < 10) {
      setFormError(
        "Alamat jalan wajib diisi lengkap (nama jalan, nomor rumah, RT/RW).",
      );
      return;
    }

    setSubmitting(true);
    try {
      const paymentGroup = paymentGroups.find(
        (g) => g.category === paymentCategory,
      );
      const paymentChannelObj =
        paymentGroup?.channels.find((c) => c.duitkuCode === selectedDuitkuCode) ??
        paymentGroup?.channels.find((c) => c.id === paymentChannel) ??
        paymentGroup?.channels[0];

      const returnUrl =
        typeof window !== "undefined"
          ? `${window.location.origin}/order-confirmation`
          : undefined;

      if (
        isAuthenticated &&
        !selectedSavedAddressId &&
        saveAddressOnCheckout
      ) {
        try {
          await addAddress({
            label: addressLabel,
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
            isDefault: (customer?.saved_addresses.length ?? 0) === 0,
          });
        } catch {
          // Non-blocking: saving address must not prevent order placement
        }
      }

      const { order, paymentUrl } = await orderService.checkout({
        address: {
          recipientName: recipientName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          label: addressLabel,
          province,
          city,
          district: district.trim(),
          subDistrict: subDistrict.trim(),
          postalCode: postalCode.trim(),
          areaId: areaId || undefined,
          streetAddress: streetAddress.trim(),
          courierNote: courierNote.trim() || undefined,
        },
        courierName: `${selectedCourierObj.name} (${selectedCourierObj.service})`,
        courierCompany: selectedCourierObj.courierCode,
        courierType: selectedCourierObj.serviceCode,
        shippingCost,
        paymentChannel: paymentChannelObj?.id ?? paymentChannel,
        duitkuCode: paymentChannelObj?.duitkuCode ?? selectedDuitkuCode,
        paymentChannelLabel: paymentChannelObj?.label ?? paymentChannel,
        promoCode: appliedPromo,
        useInsurance: settings.insurance_enabled && useInsurance,
        useGiftBox: settings.gift_box_enabled && useGiftBox,
        items: safeItems,
        returnUrl,
      });

      saveOrder(order);
      clearCart();
      if (
        paymentUrl &&
        (paymentUrl.startsWith("https://") || paymentUrl.startsWith("http://")) &&
        paymentChannel !== "cod"
      ) {
        window.location.href = paymentUrl;
        return;
      }
      router.push(`/orders/${order.orderNumber}?placed=1`);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat memproses pesanan.",
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col">
      <StorefrontHeader showCategories={false} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-32 pt-6 md:px-8 lg:pb-14">
        <div className="mb-6 flex items-center justify-between border-b border-dashed border-ink/15 pb-4">
          <Link
            href="/bag"
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted transition-colors hover:text-ink"
          >
            <span>&larr;</span>
            <span>Kembali ke Bag</span>
          </Link>
          <span className="font-mono text-[11px] uppercase tracking-widest text-gold-deep">
            Checkout Nasional Indonesia
          </span>
        </div>

        {safeItems.length === 0 ? (
          <section className="mx-auto flex max-w-md flex-col items-center gap-4 rounded-3xl border border-gold-deep/25 bg-wall-highlight/85 px-6 py-14 text-center">
            <HookSvg width={40} height={50} />
            <p className="font-mono text-xs uppercase tracking-widest text-gold-deep">
              Bag Kosong
            </p>
            <h1 className="font-serif text-3xl text-ink">
              Belum ada produk untuk di-checkout
            </h1>
            <p className="text-sm text-muted">
              Pilih pakaian dari rail terlebih dahulu sebelum melanjutkan ke
              pengiriman.
            </p>
            <Link
              href="/"
              className="mt-2 inline-flex h-12 items-center justify-center rounded-full bg-ink px-7 text-sm font-semibold text-gold-light"
            >
              Lihat Koleksi
            </Link>
          </section>
        ) : (
          <form
            id="malega-checkout-form"
            onSubmit={handleSubmit}
            className="grid grid-cols-1 gap-8 lg:grid-cols-[1.35fr_0.85fr] lg:items-start lg:gap-10"
          >
            {/* Left Column: Indonesian National Checkout Sections */}
            <div className="space-y-6">
              <div>
                <h1 className="font-serif text-4xl tracking-tight text-ink">
                  Pengiriman &amp; Pembayaran
                </h1>
                <p className="mt-1 text-sm text-muted">
                  Lengkapi data penerima dan alamat Indonesia untuk kalkulasi
                  kurir nasional serta pelacakan resi otomatis.
                </p>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-2xl border border-red-800/30 bg-red-50/90 px-4 py-3 text-sm text-red-900"
                >
                  {formError}
                </div>
              )}

              {/* 1. Data Penerima & Member Quick Access */}
              <section className="rounded-3xl border border-[#dcd6cb] bg-wall-highlight/85 p-5 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-ink/15 pb-3">
                  <span className="font-mono text-xs uppercase tracking-widest text-gold-deep">
                    01 · Data Penerima
                  </span>
                  {isAuthenticated && customer ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-deep/40 bg-gold-soft px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-ink">
                      <span className="h-1.5 w-1.5 rounded-full bg-gold-deep" />
                      <span>
                        {customer.membership_tier} Member · {customer.name}
                      </span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setAuthModalOpen(true)}
                      className="rounded-full border border-gold-deep/45 bg-gold-soft px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink transition-colors hover:bg-gold"
                    >
                      Masuk / Daftar Member
                    </button>
                  )}
                </div>

                {!isAuthenticated && (
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold-deep/25 bg-wall/75 px-4 py-3 text-xs">
                    <p className="text-muted">
                      Punya akun Member Malega? Masuk untuk isi alamat tersimpan
                      otomatis &amp; buka voucher eksklusif member.
                    </p>
                    <button
                      type="button"
                      onClick={() => setAuthModalOpen(true)}
                      className="shrink-0 font-mono text-[11px] font-semibold uppercase tracking-wider text-gold-deep hover:underline"
                    >
                      Masuk dengan Email &rarr;
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="recipientName"
                      className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-muted"
                    >
                      Nama Lengkap Penerima *
                    </label>
                    <input
                      id="recipientName"
                      type="text"
                      required
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="Contoh: Raka Pratama"
                      className={FIELD_CLASS}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="phone"
                      className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-muted"
                    >
                      No. Handphone / WhatsApp *
                    </label>
                    <input
                      id="phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="081234567890"
                      className={MONO_FIELD_CLASS}
                    />
                    <p className="mt-1 text-[11px] text-muted">
                      Untuk koordinasi kurir &amp; notifikasi resi.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="email"
                      className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-muted"
                    >
                      Email *
                    </label>
                    <input
                      id="email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className={FIELD_CLASS}
                    />
                  </div>
                </div>
              </section>

              {/* 2. Alamat Pengiriman Lengkap */}
              <section className="rounded-3xl border border-[#dcd6cb] bg-wall-highlight/85 p-5 sm:p-6">
                <div className="mb-4 flex flex-col gap-3 border-b border-dashed border-ink/15 pb-3 sm:flex-row sm:items-center sm:justify-between">
                  <span className="font-mono text-xs uppercase tracking-widest text-gold-deep">
                    02 · Alamat Pengiriman Indonesia
                  </span>
                  <div className="grid w-full grid-cols-4 gap-1.5 sm:flex sm:w-auto sm:flex-wrap">
                    {ADDRESS_LABELS.map((lbl) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => setAddressLabel(lbl)}
                        className={`h-9 rounded-full px-2 font-mono text-[11px] transition-colors sm:h-auto sm:px-3 sm:py-1 ${
                          addressLabel === lbl
                            ? "bg-gold text-ink font-semibold"
                            : "border border-ink/15 bg-wall text-muted hover:text-ink"
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {isAuthenticated && customer && customer.saved_addresses.length > 0 && (
                  <div className="mb-4 space-y-2 rounded-2xl border border-gold-deep/25 bg-wall/80 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-gold-deep">
                        Pilih dari Buku Alamat Tersimpan ({customer.saved_addresses.length})
                      </span>
                      <Link
                        href="/account"
                        className="font-mono text-[10px] text-muted hover:text-ink hover:underline"
                      >
                        Kelola di Akun &rarr;
                      </Link>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {customer.saved_addresses.map((addr) => {
                        const selected = selectedSavedAddressId === addr.id;
                        return (
                          <button
                            key={addr.id}
                            type="button"
                            onClick={() => applySavedAddress(addr, customer.email)}
                            className={`rounded-xl border p-2.5 text-left transition-all ${
                              selected
                                ? "border-gold-deep bg-gold-soft ring-1 ring-gold-deep"
                                : "border-ink/12 bg-wall-highlight hover:border-gold-deep/50"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="font-mono text-[10px] font-semibold uppercase text-ink">
                                {addr.label} · {addr.recipientName}
                              </span>
                              {addr.isDefault && (
                                <span className="rounded-full bg-ink px-2 py-0.5 font-mono text-[9px] text-gold-light">
                                  Utama
                                </span>
                              )}
                            </div>
                            <p className="mt-1 truncate text-xs text-muted">
                              {addr.streetAddress}, {addr.city} {addr.postalCode}
                            </p>
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSavedAddressId(null);
                          setAreaId(undefined);
                          setSelectedCourierId(null);
                          setDistrict("");
                          setSubDistrict("");
                          setPostalCode("");
                          setStreetAddress("");
                          setCourierNote("");
                          setSaveAddressOnCheckout(true);
                        }}
                        className={`rounded-xl border border-dashed p-2.5 text-left transition-all ${
                          selectedSavedAddressId === null
                            ? "border-gold-deep bg-gold-soft/45"
                            : "border-ink/20 bg-wall-highlight/60 hover:border-gold-deep/50"
                        }`}
                      >
                        <p className="font-mono text-[10px] font-semibold uppercase text-ink">
                          + Gunakan Alamat Baru
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          Ketik alamat baru &amp; simpan otomatis ke akun
                        </p>
                      </button>
                    </div>
                  </div>
                )}

                <div className="mb-4 rounded-2xl border border-gold-deep/25 bg-wall/75 p-3.5">
                  <BiteshipAreaPicker
                    areaId={areaId}
                    postalCode={postalCode}
                    onSelectArea={handleAreaSelected}
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="province"
                      className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-muted"
                    >
                      Provinsi *
                    </label>
                    <select
                      id="province"
                      value={province}
                      onChange={(e) => handleProvinceChange(e.target.value)}
                      className={SELECT_CLASS}
                    >
                      {provinceOptions.map((pName) => (
                        <option key={pName} value={pName}>
                          {pName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="city"
                      className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-muted"
                    >
                      Kota / Kabupaten *
                    </label>
                    <select
                      id="city"
                      value={city}
                      onChange={(e) => handleCityChange(e.target.value)}
                      className={SELECT_CLASS}
                    >
                      {cityOptions.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="district"
                      className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-muted"
                    >
                      Kecamatan *
                    </label>
                    <input
                      id="district"
                      type="text"
                      required
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      placeholder="Contoh: Kebayoran Baru"
                      className={FIELD_CLASS}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="subDistrict"
                      className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-muted"
                    >
                      Kelurahan / Desa *
                    </label>
                    <input
                      id="subDistrict"
                      type="text"
                      required
                      value={subDistrict}
                      onChange={(e) => setSubDistrict(e.target.value)}
                      placeholder="Contoh: Senopati"
                      className={FIELD_CLASS}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="streetAddress"
                      className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-muted"
                    >
                      Alamat Lengkap (Jalan, No. Rumah, RT/RW, Gedung) *
                    </label>
                    <textarea
                      id="streetAddress"
                      required
                      rows={3}
                      value={streetAddress}
                      onChange={(e) => setStreetAddress(e.target.value)}
                      placeholder="Contoh: Jl. Senopati Raya No. 48, RT 04/RW 02"
                      className="w-full rounded-2xl border border-ink/15 bg-wall px-4 py-3 text-base text-ink placeholder:text-muted transition-all focus:border-gold-deep focus:outline-none focus:ring-2 focus:ring-gold/25 sm:rounded-xl sm:px-3.5 sm:py-2.5 sm:text-sm"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="postalCode"
                      className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-muted"
                    >
                      Kode Pos (5 Digit) *
                    </label>
                    <input
                      id="postalCode"
                      type="text"
                      inputMode="numeric"
                      maxLength={5}
                      required
                      value={postalCode}
                      onChange={(e) => {
                        setPostalCode(e.target.value.replace(/\D/g, ""));
                        setAreaId(undefined);
                        setSelectedCourierId(null);
                      }}
                      placeholder="12190"
                      className={MONO_FIELD_CLASS}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="courierNote"
                      className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-muted"
                    >
                      Patokan / Catatan Kurir (Opsional)
                    </label>
                    <input
                      id="courierNote"
                      type="text"
                      value={courierNote}
                      onChange={(e) => setCourierNote(e.target.value)}
                      placeholder="Contoh: Pagar hitam, titip ke satpam"
                      className={FIELD_CLASS}
                    />
                  </div>
                </div>

                {isAuthenticated && !selectedSavedAddressId && (
                  <label className="mt-4 flex cursor-pointer items-center gap-2.5 border-t border-dashed border-ink/15 pt-3.5 text-xs text-ink">
                    <input
                      type="checkbox"
                      checked={saveAddressOnCheckout}
                      onChange={(e) => setSaveAddressOnCheckout(e.target.checked)}
                      className="h-4 w-4 accent-gold-deep"
                    />
                    <span>
                      Simpan alamat ini ke Buku Alamat Member agar checkout
                      berikutnya lebih cepat
                    </span>
                  </label>
                )}
              </section>

              {/* 3. Kurir & Layanan Pengiriman Nasional */}
              <section className="rounded-3xl border border-[#dcd6cb] bg-wall-highlight/85 p-5 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-ink/15 pb-3">
                  <div>
                    <span className="font-mono text-xs uppercase tracking-widest text-gold-deep">
                      03 · Kurir &amp; Pengiriman
                    </span>
                    <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[10px] text-muted">
                      <span
                        className={`rounded-full px-2 py-0.5 uppercase tracking-wider ${
                          shippingRatesData?.source === "biteship_live"
                            ? "bg-emerald-900/10 text-emerald-900"
                            : "bg-gold-soft text-ink"
                        }`}
                      >
                        {fetchingShippingRates
                          ? "Menghitung Ongkir..."
                          : shippingRatesData?.source === "biteship_live"
                            ? "Tarif Live Biteship"
                            : "Estimasi Tarif Kurir"}
                      </span>
                      {shippingRatesData?.totalWeightGrams ? (
                        <span>
                          Berat Paket: {shippingRatesData.totalWeightGrams}g
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-muted">
                    Tujuan: {city} ({cleanPostalForRates})
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {courierList.map((c) => {
                    const rowKey = c.id ?? `${c.code}-${c.service}`;
                    const unavailable =
                      Boolean(c.jabodetabekOnly) && !inJabodetabek;
                    const cost =
                      liveCouriers && liveCouriers.length > 0
                        ? c.baseCost
                        : calculateCourierCost(c.code, province, afterDiscount);
                    const selected =
                      (selectedCourierObj.id ?? `${selectedCourierObj.code}-${selectedCourierObj.service}`) ===
                      rowKey;
                    return (
                      <button
                        key={rowKey}
                        type="button"
                        disabled={unavailable}
                        onClick={() => {
                          setCourierCode(c.code);
                          setSelectedCourierId(c.id ?? c.code);
                        }}
                        className={`flex items-start justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all ${
                          unavailable
                            ? "cursor-not-allowed border-dashed border-ink/15 bg-wall/50 opacity-50"
                            : selected
                              ? "border-gold-deep bg-gold-soft ring-1 ring-gold-deep"
                              : "border-ink/15 bg-wall hover:border-gold-deep/60"
                        }`}
                      >
                        <div>
                          <p className="text-sm font-semibold text-ink">
                            {c.name} ·{" "}
                            <span className="font-normal">{c.service}</span>
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-muted">
                            {unavailable ? "Khusus Jabodetabek" : `Estimasi ${c.etaText}`}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-semibold text-ink">
                          {cost === 0 ? "Gratis" : formatPrice(cost, activeCurrency)}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Add-ons: Insurance & Gift Box */}
                {(settings.insurance_enabled || settings.gift_box_enabled) && (
                  <div className="mt-4 grid grid-cols-1 gap-2.5 border-t border-dashed border-ink/15 pt-4 sm:grid-cols-2">
                    {settings.insurance_enabled && (
                      <label className="flex cursor-pointer items-center justify-between rounded-xl border border-ink/12 bg-wall px-3.5 py-2.5">
                        <span className="flex items-center gap-2.5 text-xs font-medium text-ink">
                          <input
                            type="checkbox"
                            checked={useInsurance}
                            onChange={(e) => setUseInsurance(e.target.checked)}
                            className="h-4 w-4 accent-gold-deep"
                          />
                          <span>Asuransi Pengiriman</span>
                        </span>
                        <span className="font-mono text-xs text-muted">
                          {settings.insurance_fee === 0
                            ? "Gratis"
                            : `+${formatPrice(settings.insurance_fee, activeCurrency)}`}
                        </span>
                      </label>
                    )}

                    {settings.gift_box_enabled && (
                      <label className="flex cursor-pointer items-center justify-between rounded-xl border border-ink/12 bg-wall px-3.5 py-2.5">
                        <span className="flex items-center gap-2.5 text-xs font-medium text-ink">
                          <input
                            type="checkbox"
                            checked={useGiftBox}
                            onChange={(e) => setUseGiftBox(e.target.checked)}
                            className="h-4 w-4 accent-gold-deep"
                          />
                          <span>Exclusive Malega Hardbox</span>
                        </span>
                        <span className="font-mono text-xs text-muted">
                          {settings.gift_box_fee === 0
                            ? "Gratis"
                            : `+${formatPrice(settings.gift_box_fee, activeCurrency)}`}
                        </span>
                      </label>
                    )}
                  </div>
                )}
              </section>

              {/* 4. Metode Pembayaran */}
              <section className="rounded-3xl border border-[#dcd6cb] bg-wall-highlight/85 p-5 sm:p-6">
                <div className="mb-4 border-b border-dashed border-ink/15 pb-3">
                  <span className="font-mono text-xs uppercase tracking-widest text-gold-deep">
                    04 · Metode Pembayaran
                  </span>
                </div>

                <div className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                  {paymentGroups.map((group) => (
                    <button
                      key={group.category}
                      type="button"
                      onClick={() => handleCategoryChange(group.category)}
                      className={`min-h-10 rounded-xl px-3 py-2 font-mono text-xs transition-colors sm:min-h-0 sm:rounded-full sm:px-3.5 sm:py-1.5 ${
                        paymentCategory === group.category
                          ? "bg-ink text-gold-light font-semibold"
                          : "border border-ink/15 bg-wall text-muted hover:text-ink"
                      }`}
                    >
                      {group.categoryLabel.split(" (")[0]}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {(
                    paymentGroups.find((g) => g.category === paymentCategory)
                      ?.channels ?? []
                  ).map((ch) => {
                    const active =
                      selectedDuitkuCode === ch.duitkuCode ||
                      paymentChannel === ch.id;
                    return (
                      <button
                        key={`${ch.id}-${ch.duitkuCode}`}
                        type="button"
                        onClick={() => {
                          setPaymentChannel(ch.id);
                          setSelectedDuitkuCode(ch.duitkuCode);
                        }}
                        className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left transition-all ${
                          active
                            ? "border-gold-deep bg-gold-soft ring-1 ring-gold-deep"
                            : "border-ink/15 bg-wall hover:border-gold-deep/60"
                        }`}
                      >
                        <div>
                          <p className="text-sm font-medium text-ink">
                            {ch.label}
                          </p>
                          <p className="font-mono text-[11px] text-muted">
                            {ch.hint}
                          </p>
                        </div>
                        <span
                          className={`h-4 w-4 rounded-full border ${
                            active
                              ? "border-4 border-gold-deep bg-ink"
                              : "border-ink/30"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Right Column: Sticky Order Summary */}
            <aside className="lg:sticky lg:top-24">
              <div className="rounded-3xl border border-gold-deep/35 bg-wall-highlight/95 p-6 shadow-md">
                <div className="flex items-center justify-between border-b border-dashed border-ink/15 pb-3">
                  <h2 className="font-serif text-2xl text-ink">
                    Ringkasan Pesanan
                  </h2>
                  <span className="font-mono text-xs text-muted">
                    {totalQty} item
                  </span>
                </div>

                {/* Mini Item Preview */}
                <ul className="mt-4 max-h-64 space-y-3 overflow-y-auto pr-1">
                  {safeItems.map((item) => (
                    <li
                      key={item.sku}
                      className="flex items-center gap-3 rounded-xl border border-ink/8 bg-wall/70 p-2.5"
                    >
                      <div className="relative h-14 w-12 shrink-0 overflow-hidden rounded-lg bg-wall-highlight">
                        <Image
                          src={item.imageUrl}
                          alt={item.name}
                          fill
                          sizes="48px"
                          className="object-contain p-1"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-serif text-base text-ink">
                          {item.name}
                        </p>
                        <p className="font-mono text-[10px] uppercase text-muted">
                          {item.colorName} · {item.size} × {item.quantity}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-semibold text-ink">
                        {formatPrice(item.unitPrice * item.quantity, item.currency ?? activeCurrency)}
                      </span>
                    </li>
                  ))}
                </ul>

                {/* Promo */}
                <div className="mt-4 flex gap-2 border-t border-dashed border-ink/15 pt-4">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value)}
                    placeholder="Kode promo (MALEGA10)"
                    className="h-12 min-w-0 flex-1 rounded-2xl border border-ink/15 bg-wall px-4 font-mono text-base uppercase text-ink placeholder:normal-case placeholder:text-muted transition-all focus:border-gold-deep focus:outline-none focus:ring-2 focus:ring-gold/25 sm:h-10 sm:rounded-full sm:px-3.5 sm:text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    className="h-12 shrink-0 rounded-2xl border border-gold-deep/45 bg-gold-soft px-5 font-mono text-xs font-semibold uppercase text-ink hover:bg-gold sm:h-10 sm:rounded-full sm:px-4"
                  >
                    Pakai
                  </button>
                </div>
                {promoMsg && (
                  <p className="mt-1.5 font-mono text-[11px] text-gold-deep">
                    {promoMsg}
                  </p>
                )}

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setShowVoucherPicker((v) => !v)}
                    className="font-mono text-[11px] text-gold-deep hover:underline"
                  >
                    {showVoucherPicker
                      ? "Tutup daftar voucher"
                      : "Lihat voucher member & promo tersedia"}
                  </button>
                  {!isAuthenticated && (
                    <button
                      type="button"
                      onClick={() => setAuthModalOpen(true)}
                      className="font-mono text-[11px] text-ink underline decoration-gold-deep/60 underline-offset-2"
                    >
                      Masuk Member
                    </button>
                  )}
                </div>

                {showVoucherPicker && (
                  <div className="mt-3 rounded-2xl border border-ink/12 bg-wall/75 p-3">
                    <MemberVouchersPanel
                      compact
                      showTiers={false}
                      subtotal={subtotal}
                      appliedCode={appliedPromo}
                      onSelectVoucher={(code) => {
                        void applyPromoCode(code);
                      }}
                      onRequestAuth={() => setAuthModalOpen(true)}
                    />
                  </div>
                )}

                <dl className="mt-4 space-y-2 border-t border-dashed border-ink/15 pt-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-muted">Subtotal</dt>
                    <dd className="font-mono text-ink">{formatPrice(subtotal, activeCurrency)}</dd>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-gold-deep">
                      <dt>Diskon ({appliedPromo})</dt>
                      <dd className="font-mono">-{formatPrice(discount, activeCurrency)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <dt className="text-muted">Ongkos Kirim</dt>
                    <dd className="font-mono text-ink">
                      {shippingCost === 0 ? "Gratis" : formatPrice(shippingCost, activeCurrency)}
                    </dd>
                  </div>
                  {insuranceCost > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-muted">Asuransi Pengiriman</dt>
                      <dd className="font-mono text-ink">{formatPrice(insuranceCost, activeCurrency)}</dd>
                    </div>
                  )}
                  {giftBoxCost > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-muted">Malega Hardbox</dt>
                      <dd className="font-mono text-ink">{formatPrice(giftBoxCost, activeCurrency)}</dd>
                    </div>
                  )}
                  {serviceFee > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-muted">Biaya Layanan</dt>
                      <dd className="font-mono text-ink">{formatPrice(serviceFee, activeCurrency)}</dd>
                    </div>
                  )}
                  {taxCost > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-muted">Pajak / PPN ({settings.tax_percentage}%)</dt>
                      <dd className="font-mono text-ink">{formatPrice(taxCost, activeCurrency)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-dashed border-ink/15 pt-3 text-base font-semibold text-ink">
                    <dt>Total Tagihan</dt>
                    <dd className="font-mono text-lg">{formatPrice(total, activeCurrency)}</dd>
                  </div>
                </dl>

                <button
                  type="submit"
                  disabled={submitting}
                  className="mt-5 hidden h-14 w-full items-center justify-between rounded-full bg-ink pl-6 pr-2.5 text-sm font-semibold text-wall transition-opacity hover:opacity-90 disabled:opacity-60 lg:flex"
                >
                  <span>
                    {submitting ? "Membuat Pesanan..." : "Buat Pesanan & Bayar"}
                  </span>
                  <span className="flex h-9 items-center gap-2 rounded-full bg-gold px-4 font-mono text-xs font-semibold text-ink">
                    <span>{formatPrice(total, activeCurrency)}</span>
                    <span>&rarr;</span>
                  </span>
                </button>
              </div>
            </aside>
          </form>
        )}
      </main>

      {/* Mobile Sticky Pay Button */}
      {mounted && safeItems.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-gold-deep/30 bg-wall-highlight/95 px-4 pb-[max(14px,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md lg:hidden">
          <button
            type="submit"
            form="malega-checkout-form"
            disabled={submitting}
            className="flex h-13 w-full items-center justify-between rounded-full bg-ink pl-6 pr-2 text-sm font-semibold text-wall disabled:opacity-60"
          >
            <span>
              {submitting ? "Memproses..." : `Bayar Sekarang (${totalQty})`}
            </span>
            <span className="flex h-9 items-center gap-2 rounded-full bg-gold px-4 font-mono text-xs font-semibold text-ink">
              <span>{formatPrice(total, activeCurrency)}</span>
              <span>&rarr;</span>
            </span>
          </button>
        </div>
      )}

      <MemberAuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={() => {
          autoFilledRef.current = false;
        }}
      />
    </div>
  );
}
