"use client";

import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { StorefrontHeader } from "@/components/shared/storefront-header";
import { SHIPPING_STAGE_SEQUENCE } from "@/data/indonesia-shipping";
import { formatPrice } from "@/lib/format";
import { orderService } from "@/services/order-service";
import { useOrderStore } from "@/stores/order-store";

const emptySubscribe = () => () => {};

function formatWib(iso: string): string {
  if (!iso) return "";
  try {
    return (
      new Intl.DateTimeFormat("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Jakarta",
      }).format(new Date(iso)) + " WIB"
    );
  } catch {
    return iso;
  }
}

export function OrderTrackingView() {
  const params = useParams<{ orderNumber: string }>();
  const orderNumber = decodeURIComponent(params?.orderNumber ?? "");
  const searchParams = useSearchParams();
  const justPlaced = searchParams.get("placed") === "1";

  const orders = useOrderStore((s) => s.orders);
  const saveOrder = useOrderStore((s) => s.saveOrder);
  const advanceOrderStage = useOrderStore((s) => s.advanceOrderStage);

  const [copiedResi, setCopiedResi] = useState(false);
  const [refreshingStatus, setRefreshingStatus] = useState(false);

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const localOrder = mounted
    ? orders.find(
        (o) => o.orderNumber.toUpperCase() === orderNumber.toUpperCase(),
      ) ?? null
    : null;

  const { data: fetchedOrder, isLoading: loadingRemote, refetch } = useQuery({
    queryKey: ["order", orderNumber.toUpperCase()],
    queryFn: async () => {
      const record = await orderService.getOrder(orderNumber);
      saveOrder(record);
      return record;
    },
    enabled: mounted && Boolean(orderNumber) && orderNumber.toUpperCase() !== "MLG-260801",
    retry: false,
  });

  const order = fetchedOrder ?? localOrder ?? null;
  const isDemoOrder = order?.orderNumber.toUpperCase() === "MLG-260801";

  const handleRefreshLiveStatus = async () => {
    if (!order || isDemoOrder) return;
    setRefreshingStatus(true);
    try {
      await orderService.checkPaymentStatus(order.orderNumber);
      await refetch();
    } catch {
      await refetch();
    } finally {
      setRefreshingStatus(false);
    }
  };

  const handlePayNow = async () => {
    if (!order) return;
    if (order.payment.paymentUrl) {
      window.location.href = order.payment.paymentUrl;
      return;
    }
    try {
      const { paymentUrl } = await orderService.createPaymentInvoice({
        orderNumber: order.orderNumber,
        duitkuCode: order.payment.duitkuCode ?? undefined,
        returnUrl: `${window.location.origin}/order-confirmation`,
      });
      if (paymentUrl) {
        window.location.href = paymentUrl;
      }
    } catch {
      await refetch();
    }
  };

  const handleCopyResi = async () => {
    if (!order) return;
    try {
      await navigator.clipboard.writeText(order.trackingNumber);
      setCopiedResi(true);
      setTimeout(() => setCopiedResi(false), 2000);
    } catch {
      // Ignore clipboard failures on insecure origins
    }
  };

  const activeStageIdx = order
    ? SHIPPING_STAGE_SEQUENCE.findIndex((s) => s.key === order.currentStage)
    : 0;
  const isDelivered = order?.currentStage === "delivered";

  return (
    <div className="flex min-h-screen w-full flex-col">
      <StorefrontHeader showCategories={false} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 md:px-8 md:py-8">
        <div className="mb-6 flex items-center justify-between border-b border-dashed border-ink/15 pb-4">
          <Link
            href="/orders"
            className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-wider text-muted transition-colors hover:text-ink"
          >
            <span>&larr;</span>
            <span>Semua Pesanan</span>
          </Link>
          <span className="font-mono text-[11px] uppercase tracking-widest text-gold-deep">
            Tahapan Pengiriman
          </span>
        </div>

        {!mounted || loadingRemote ? (
          <div className="flex min-h-[320px] items-center justify-center font-mono text-xs uppercase tracking-widest text-muted">
            Memuat Status Pengiriman...
          </div>
        ) : !order ? (
          <section className="mx-auto max-w-md rounded-3xl border border-gold-deep/30 bg-wall-highlight/85 p-8 text-center">
            <p className="font-mono text-xs uppercase tracking-widest text-gold-deep">
              Tidak Ditemukan
            </p>
            <h1 className="mt-2 font-serif text-3xl text-ink">
              Pesanan {orderNumber} tidak ditemukan
            </h1>
            <p className="mt-2 text-sm text-muted">
              Periksa kembali nomor pesanan Anda atau lihat daftar riwayat
              pesanan yang tersedia.
            </p>
            <Link
              href="/orders"
              className="mt-5 inline-flex h-11 items-center justify-center rounded-full bg-ink px-6 text-sm font-semibold text-gold-light"
            >
              Kembali ke Lacak Pesanan
            </Link>
          </section>
        ) : (
          <div className="space-y-6">
            {justPlaced && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gold/50 bg-ink px-5 py-4 text-wall">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-widest text-gold">
                    Pesanan Berhasil Dibuat
                  </p>
                  <p className="mt-0.5 text-sm text-wall/90">
                    Terima kasih, {order.address.recipientName}. Pesanan{" "}
                    <b>{order.orderNumber}</b> telah tercatat di sistem kami
                    {order.trackingNumber !== order.orderNumber
                      ? ` dengan nomor resi ${order.trackingNumber}`
                      : ""}.
                  </p>
                </div>
                <span className="rounded-full bg-gold px-3.5 py-1 font-mono text-xs font-semibold text-ink">
                  {order.payment.status === "paid"
                    ? "Pembayaran Terverifikasi"
                    : order.payment.status === "awaiting_cod"
                      ? "Bayar di Tempat (COD)"
                      : order.payment.status === "failed"
                        ? "Pembayaran Gagal"
                        : "Menunggu Pembayaran"}
                </span>
              </div>
            )}

            {/* Top Hero Card: Tracking Summary + 7-Stage Visual Stepper */}
            <section className="rounded-3xl border border-gold-deep/35 bg-wall-highlight/90 p-5 shadow-sm sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-dashed border-ink/15 pb-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-xs uppercase tracking-widest text-gold-deep">
                      Order {order.orderNumber}
                    </span>
                    <span className="rounded-full bg-gold px-3 py-0.5 font-mono text-[11px] font-semibold uppercase text-ink">
                      {SHIPPING_STAGE_SEQUENCE[activeStageIdx]?.shortLabel}
                    </span>
                  </div>
                  <h1 className="mt-1.5 font-serif text-3xl text-ink sm:text-4xl">
                    {SHIPPING_STAGE_SEQUENCE[activeStageIdx]?.title}
                  </h1>
                  <p className="mt-1 font-mono text-xs text-muted">
                    Kurir: {order.courier.name} ({order.courier.service}) ·
                    Estimasi tiba: {order.estimatedArrivalText}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="rounded-2xl border border-ink/12 bg-wall px-4 py-2">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-muted">
                      Nomor Resi
                    </p>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-ink">
                        {order.trackingNumber}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyResi}
                        className="rounded-full bg-gold-soft px-2 py-0.5 font-mono text-[10px] font-semibold text-gold-deep hover:bg-gold hover:text-ink"
                      >
                        {copiedResi ? "Tersalin" : "Salin"}
                      </button>
                    </div>
                  </div>

                  {order.payment.status === "pending" && !isDemoOrder && (
                    <button
                      type="button"
                      onClick={handlePayNow}
                      className="h-11 rounded-full bg-gold px-5 font-mono text-xs font-semibold uppercase tracking-wider text-ink transition-opacity hover:opacity-90"
                    >
                      Bayar Sekarang &rarr;
                    </button>
                  )}

                  {isDemoOrder && !isDelivered ? (
                    <button
                      type="button"
                      onClick={() => advanceOrderStage(order.orderNumber)}
                      className="h-11 rounded-full bg-ink px-5 font-mono text-xs font-semibold uppercase tracking-wider text-gold-light transition-opacity hover:opacity-90"
                    >
                      Simulasi Tahap Berikutnya &rarr;
                    </button>
                  ) : !isDemoOrder ? (
                    <button
                      type="button"
                      disabled={refreshingStatus}
                      onClick={handleRefreshLiveStatus}
                      className="h-11 rounded-full bg-ink px-5 font-mono text-xs font-semibold uppercase tracking-wider text-gold-light transition-opacity hover:opacity-90 disabled:opacity-60"
                    >
                      {refreshingStatus ? "Menyinkronkan..." : "Cek Status Live"}
                    </button>
                  ) : null}
                </div>
              </div>

              {/* 7-Stage Progress Bar */}
              <div className="mt-6">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-7 md:gap-2">
                  {SHIPPING_STAGE_SEQUENCE.map((stage, idx) => {
                    const isDone = idx < activeStageIdx;
                    const isCurrent = idx === activeStageIdx;
                    return (
                      <div
                        key={stage.key}
                        className="flex items-center gap-3 md:flex-col md:items-center md:text-center"
                      >
                        <div className="relative flex items-center md:w-full md:justify-center">
                          {idx > 0 && (
                            <span
                              className={`hidden h-0.5 flex-1 md:block ${
                                idx <= activeStageIdx
                                  ? "bg-gold-deep"
                                  : "bg-ink/12"
                              }`}
                            />
                          )}
                          <span
                            className={`relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full font-mono text-xs font-semibold transition-all ${
                              isCurrent
                                ? "bg-gold text-ink ring-4 ring-gold/30"
                                : isDone
                                  ? "bg-ink text-gold"
                                  : "border border-dashed border-ink/25 bg-wall text-muted"
                            }`}
                          >
                            {isDone ? "✓" : idx + 1}
                          </span>
                          {idx < SHIPPING_STAGE_SEQUENCE.length - 1 && (
                            <span
                              className={`hidden h-0.5 flex-1 md:block ${
                                idx < activeStageIdx
                                  ? "bg-gold-deep"
                                  : "bg-ink/12"
                              }`}
                            />
                          )}
                        </div>
                        <span
                          className={`text-xs leading-tight ${
                            isCurrent
                              ? "font-semibold text-ink"
                              : isDone
                                ? "font-medium text-ink/80"
                                : "text-muted"
                          }`}
                        >
                          {stage.shortLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* 2-Column Details: Timeline Logs & Recipient/Items */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
              {/* Left: Detailed Tracking Timeline */}
              <section className="rounded-3xl border border-[#dcd6cb] bg-wall-highlight/85 p-5 sm:p-6">
                <h2 className="border-b border-dashed border-ink/15 pb-3 font-serif text-2xl text-ink">
                  Riwayat Perjalanan Paket
                </h2>

                <ol className="mt-5 space-y-5">
                  {[...order.timeline].reverse().map((ev, idx) => (
                    <li key={`${ev.stage}-${idx}`} className="relative flex gap-4">
                      <div className="flex flex-col items-center">
                        <span
                          className={`mt-1 h-3 w-3 shrink-0 rounded-full ${
                            ev.stage === order.currentStage
                              ? "bg-gold ring-4 ring-gold/30"
                              : ev.completed
                                ? "bg-ink"
                                : "border border-ink/30 bg-wall"
                          }`}
                        />
                        <span className="mt-1.5 w-px flex-1 bg-ink/12" />
                      </div>

                      <div
                        className={`pb-2 ${
                          ev.completed ? "opacity-100" : "opacity-45"
                        }`}
                      >
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                          <h3 className="text-sm font-semibold text-ink">
                            {ev.title}
                          </h3>
                          {ev.completed && ev.timestampIso && (
                            <span className="font-mono text-[11px] text-gold-deep">
                              {formatWib(ev.timestampIso)}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-muted">
                          {ev.description}
                        </p>
                        <p className="mt-1 font-mono text-[11px] text-ink/75">
                          Lokasi: {ev.location}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>

              {/* Right: Recipient Address, Payment & Items */}
              <aside className="space-y-5">
                {/* Address Card */}
                <section className="rounded-3xl border border-[#dcd6cb] bg-wall-highlight/85 p-5 sm:p-6">
                  <div className="flex items-center justify-between border-b border-dashed border-ink/15 pb-3">
                    <h2 className="font-serif text-2xl text-ink">
                      Alamat Pengiriman
                    </h2>
                    <span className="rounded-full bg-gold-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-gold-deep">
                      {order.address.label}
                    </span>
                  </div>

                  <div className="mt-4 space-y-1.5 text-sm">
                    <p className="font-semibold text-ink">
                      {order.address.recipientName}
                    </p>
                    <p className="font-mono text-xs text-muted">
                      {order.address.phone} · {order.address.email}
                    </p>
                    <p className="pt-1 leading-relaxed text-ink/90">
                      {order.address.streetAddress}
                    </p>
                    <p className="text-xs text-muted">
                      {[
                        order.address.subDistrict ? `Kel. ${order.address.subDistrict}` : "",
                        order.address.district ? `Kec. ${order.address.district}` : "",
                        order.address.city,
                        `${order.address.province} ${order.address.postalCode}`.trim(),
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                    {order.address.courierNote && (
                      <p className="mt-2 rounded-xl border border-dashed border-ink/15 bg-wall px-3 py-2 text-xs text-muted">
                        Catatan kurir: &ldquo;{order.address.courierNote}&rdquo;
                      </p>
                    )}
                  </div>
                </section>

                {/* Items & Payment Card */}
                <section className="rounded-3xl border border-[#dcd6cb] bg-wall-highlight/85 p-5 sm:p-6">
                  <h2 className="border-b border-dashed border-ink/15 pb-3 font-serif text-2xl text-ink">
                    Rincian Produk &amp; Pembayaran
                  </h2>

                  <ul className="mt-4 space-y-3">
                    {order.items.map((item) => (
                      <li
                        key={item.sku}
                        className="flex items-center gap-3 rounded-xl border border-ink/8 bg-wall/75 p-2.5"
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
                            {item.colorName} · Size {item.size} × {item.quantity}
                          </p>
                        </div>
                        <span className="font-mono text-xs font-semibold text-ink">
                          {formatPrice(item.unitPrice * item.quantity, item.currency ?? "IDR")}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <dl className="mt-4 space-y-1.5 border-t border-dashed border-ink/15 pt-4 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-muted">Metode Pembayaran</dt>
                      <dd className="font-medium text-ink">
                        {order.payment.channelLabel}
                      </dd>
                    </div>
                    {order.payment.vaNumber && (
                      <div className="flex justify-between">
                        <dt className="text-muted">Nomor Virtual Account</dt>
                        <dd className="font-mono font-semibold text-gold-deep">
                          {order.payment.vaNumber}
                        </dd>
                      </div>
                    )}
                    {order.payment.reference && (
                      <div className="flex justify-between">
                        <dt className="text-muted">Referensi Transaksi</dt>
                        <dd className="font-mono text-ink">
                          {order.payment.reference}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <dt className="text-muted">Subtotal</dt>
                      <dd className="font-mono text-ink">
                        {formatPrice(order.pricing.subtotal, "IDR")}
                      </dd>
                    </div>
                    {order.pricing.discount > 0 && (
                      <div className="flex justify-between text-gold-deep">
                        <dt>Diskon ({order.pricing.promoCode || "Voucher"})</dt>
                        <dd className="font-mono">
                          -{formatPrice(order.pricing.discount, "IDR")}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <dt className="text-muted">Ongkos Kirim</dt>
                      <dd className="font-mono text-ink">
                        {order.pricing.shippingCost === 0
                          ? "Gratis"
                          : formatPrice(order.pricing.shippingCost, "IDR")}
                      </dd>
                    </div>
                    {order.pricing.insuranceCost > 0 && (
                      <div className="flex justify-between">
                        <dt className="text-muted">Asuransi Pengiriman</dt>
                        <dd className="font-mono text-ink">
                          {formatPrice(order.pricing.insuranceCost, "IDR")}
                        </dd>
                      </div>
                    )}
                    {order.pricing.giftBoxCost > 0 && (
                      <div className="flex justify-between">
                        <dt className="text-muted">Malega Hardbox</dt>
                        <dd className="font-mono text-ink">
                          {formatPrice(order.pricing.giftBoxCost, "IDR")}
                        </dd>
                      </div>
                    )}
                    {(order.pricing.serviceFee ?? 0) > 0 && (
                      <div className="flex justify-between">
                        <dt className="text-muted">Biaya Layanan</dt>
                        <dd className="font-mono text-ink">
                          {formatPrice(order.pricing.serviceFee ?? 0, "IDR")}
                        </dd>
                      </div>
                    )}
                    {(order.pricing.taxCost ?? 0) > 0 && (
                      <div className="flex justify-between">
                        <dt className="text-muted">Pajak / PPN</dt>
                        <dd className="font-mono text-ink">
                          {formatPrice(order.pricing.taxCost ?? 0, "IDR")}
                        </dd>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-dashed border-ink/15 pt-2.5 text-sm font-semibold text-ink">
                      <dt>Total Dibayar</dt>
                      <dd className="font-mono text-base">
                        {formatPrice(order.pricing.total, "IDR")}
                      </dd>
                    </div>
                  </dl>
                </section>
              </aside>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
