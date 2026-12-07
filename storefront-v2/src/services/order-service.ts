import {
  COURIER_OPTIONS,
  PAYMENT_CHANNELS,
  calculateCourierCost,
} from "@/data/indonesia-shipping";
import {
  GIFT_BOX_FEE,
  INSURANCE_FEE,
  buildTimelineUpTo,
} from "@/lib/order-builder";
import { apiFetch } from "@/services/api-client";
import type { CartItem } from "@/stores/cart-store";
import type {
  CheckoutFeeSettings,
  CourierCode,
  CourierOption,
  IndonesianShippingAddress,
  OrderRecord,
  PaymentCategory,
  PaymentChannel,
  ShippingAreaOption,
  ShippingStageKey,
} from "@/types/order";

export const DEFAULT_CHECKOUT_SETTINGS: CheckoutFeeSettings = {
  service_fee: 1000,
  insurance_fee: 10000,
  insurance_enabled: true,
  gift_box_fee: 15000,
  gift_box_enabled: true,
  free_shipping_threshold: 500000,
  default_shipping_fee: 15000,
  tax_percentage: 0,
  cod_fee: 0,
  cod_enabled: true,
};

export interface BackofficeShippingRateDto {
  id: string;
  courier: string;
  courier_code: string;
  service: string;
  service_code: string;
  name: string;
  cost: number;
  original_cost?: number;
  is_free_shipping?: boolean;
  etd: string;
  tier?: string;
  available?: boolean;
  disabled?: boolean;
  disabled_reason?: string | null;
}

export interface ShippingRatesResult {
  rates: CourierOption[];
  source: "biteship_live" | "fallback";
  totalWeightGrams: number;
  freeShippingApplied: boolean;
}

export interface BackofficePaymentMethodDto {
  code: string;
  name: string;
  image?: string;
  fee?: number;
}

export interface PaymentChannelGroup {
  category: PaymentCategory;
  categoryLabel: string;
  channels: Array<{
    id: PaymentChannel;
    duitkuCode: string;
    label: string;
    hint: string;
    fee: number;
  }>;
}

export interface BackofficeOrderResourceDto {
  order_number: string;
  created_at: string;
  order_status: { code: string; label: string };
  payment_status: { code: string; label: string };
  fulfillment_status: { code: string; label: string };
  pricing: {
    subtotal: number;
    discount_total: number;
    shipping_total: number;
    service_fee: number;
    insurance_fee?: number;
    gift_box_fee?: number;
    tax_total: number;
    grand_total: number;
  };
  customer?: { name?: string; email?: string; phone?: string };
  shipping_address?: {
    recipient_name?: string;
    phone?: string;
    address_line1?: string;
    address_line2?: string | null;
    city?: string;
    province?: string;
    postal_code?: string;
    courier_name?: string;
    tracking_number?: string | null;
  };
  shipment?: {
    courier?: string;
    service?: string;
    waybill_id?: string | null;
    status?: string;
    status_label?: string;
    tracking_url?: string | null;
    tracking_history?: Array<{
      note?: string;
      status?: string;
      updated_at?: string;
      location?: string;
    }> | null;
  } | null;
  payment?: {
    reference?: string | null;
    payment_method?: string | null;
    payment_method_name?: string | null;
    payment_url?: string | null;
    va_number?: string | null;
    qr_string?: string | null;
    status?: string | null;
  } | null;
  items: Array<{
    sku: string;
    product_name: string;
    variant_title?: string | null;
    unit_price: number;
    quantity: number;
    subtotal: number;
  }>;
}

export const CHANNEL_TO_DUITKU: Record<PaymentChannel, string> = {
  bca_va: "BC",
  mandiri_va: "M2",
  bni_va: "B1",
  bri_va: "BR",
  qris: "QR",
  gopay: "SP",
  ovo: "OV",
  dana: "DA",
  card_visa_mc: "VC",
  cod: "COD",
};

const DUITKU_TO_CHANNEL_META: Record<
  string,
  { category: PaymentCategory; channel: PaymentChannel; hint: string }
> = {
  BC: { category: "va", channel: "bca_va", hint: "Verifikasi otomatis" },
  M2: { category: "va", channel: "mandiri_va", hint: "Livin' by Mandiri" },
  B1: { category: "va", channel: "bni_va", hint: "BNI Mobile / ATM" },
  I1: { category: "va", channel: "bni_va", hint: "BNI Mobile / ATM" },
  BR: { category: "va", channel: "bri_va", hint: "BRImo & ATM" },
  QR: { category: "ewallet", channel: "qris", hint: "Scan QRIS instan" },
  SP: { category: "ewallet", channel: "gopay", hint: "QRIS / ShopeePay / GoPay" },
  OV: { category: "ewallet", channel: "ovo", hint: "Push notification" },
  DA: { category: "ewallet", channel: "dana", hint: "Saldo DANA instan" },
  VC: { category: "card", channel: "card_visa_mc", hint: "Visa / Mastercard / JCB" },
  COD: { category: "cod", channel: "cod", hint: "Bayar tunai / QR ke kurir" },
};

function mapDuitkuToChannel(code?: string | null): {
  category: PaymentCategory;
  channel: PaymentChannel;
  label: string;
} {
  const upper = (code ?? "VC").toUpperCase();
  const meta = DUITKU_TO_CHANNEL_META[upper];
  const channel = meta?.channel ?? "card_visa_mc";
  for (const group of PAYMENT_CHANNELS) {
    const match = group.channels.find((c) => c.id === channel);
    if (match) {
      return {
        category: group.category,
        channel,
        label: match.label,
      };
    }
  }
  return {
    category: meta?.category ?? "card",
    channel,
    label: upper,
  };
}

function mapBackofficeStage(dto: BackofficeOrderResourceDto): ShippingStageKey {
  const orderCode = dto.order_status?.code;
  const payCode = dto.payment_status?.code;
  const fulCode = dto.fulfillment_status?.code;
  const shipStatus = dto.shipment?.status?.toLowerCase();

  if (
    orderCode === "completed" ||
    fulCode === "delivered" ||
    shipStatus === "delivered"
  ) {
    return "delivered";
  }
  if (shipStatus === "out_for_delivery") {
    return "out_for_delivery";
  }
  if (
    shipStatus === "dropping_off" ||
    shipStatus === "in_transit" ||
    shipStatus === "courier_not_found" ||
    shipStatus === "on_hold"
  ) {
    return "in_transit";
  }
  if (shipStatus === "picked" || fulCode === "fulfilled") {
    return "picked_up";
  }
  if (orderCode === "processing" || payCode === "paid") {
    return "packing";
  }
  return "order_placed";
}

export function mapBackofficeOrderToRecord(
  dto: BackofficeOrderResourceDto,
  fallbackItems: CartItem[] = [],
): OrderRecord {
  const stage = mapBackofficeStage(dto);
  const city = dto.shipping_address?.city || "Jakarta Selatan";
  const courierName =
    dto.shipment?.courier ||
    dto.shipping_address?.courier_name ||
    "Malega Express";
  const courierService = dto.shipment?.service || "REG";
  const duitkuCode = (dto.payment?.payment_method ?? "VC").toUpperCase();
  const paymentMeta = mapDuitkuToChannel(duitkuCode);

  const payStatusCode = dto.payment_status?.code;
  const resolvedPayStatus: OrderRecord["payment"]["status"] =
    payStatusCode === "paid"
      ? "paid"
      : payStatusCode === "failed"
        ? "failed"
        : duitkuCode === "COD"
          ? "awaiting_cod"
          : "pending";

  const rawHistory = dto.shipment?.tracking_history;
  const timeline =
    Array.isArray(rawHistory) && rawHistory.length > 0
      ? rawHistory.map((h, i) => ({
          stage,
          title: h.status ? h.status.toUpperCase() : `Update #${i + 1}`,
          description: h.note || "Pembaruan status pengiriman.",
          location: h.location || city,
          timestampIso: h.updated_at || dto.created_at,
          completed: true,
        }))
      : buildTimelineUpTo(stage, dto.created_at, city, courierName);

  const items: CartItem[] =
    dto.items?.length > 0
      ? dto.items.map((it, idx) => {
          const matched = fallbackItems.find((f) => f.sku === it.sku);
          return {
            productId: matched?.productId ?? String(idx + 1),
            variantId: matched?.variantId,
            slug: matched?.slug ?? it.sku.toLowerCase(),
            sku: it.sku,
            name: it.product_name,
            colorName:
              matched?.colorName ??
              (it.variant_title?.split("-")[0]?.trim() || "Default"),
            size: matched?.size ?? "M",
            unitPrice: it.unit_price,
            currency: "IDR",
            imageUrl: matched?.imageUrl ?? "/images/front-1.webp",
            quantity: it.quantity,
          };
        })
      : fallbackItems;

  return {
    orderNumber: dto.order_number,
    trackingNumber:
      dto.shipment?.waybill_id ||
      dto.shipping_address?.tracking_number ||
      dto.order_number,
    createdAtIso: dto.created_at,
    estimatedArrivalText: "1–3 Hari Kerja",
    currentStage: stage,
    address: {
      recipientName:
        dto.shipping_address?.recipient_name ||
        dto.customer?.name ||
        "Pelanggan",
      email: dto.customer?.email || "",
      phone: dto.shipping_address?.phone || dto.customer?.phone || "",
      label: "Rumah",
      province: dto.shipping_address?.province || "DKI Jakarta",
      city,
      district: "",
      subDistrict: "",
      postalCode: dto.shipping_address?.postal_code || "12730",
      streetAddress: dto.shipping_address?.address_line1 || "",
      courierNote: dto.shipping_address?.address_line2 || undefined,
    },
    courier: {
      code: "jne_reg",
      name: courierName,
      service: courierService,
      etaText: "1–3 Hari Kerja",
    },
    payment: {
      category: paymentMeta.category,
      channel: paymentMeta.channel,
      channelLabel: dto.payment?.payment_method_name || paymentMeta.label,
      status: resolvedPayStatus,
      paymentUrl: dto.payment?.payment_url ?? null,
      vaNumber: dto.payment?.va_number ?? null,
      qrString: dto.payment?.qr_string ?? null,
      reference: dto.payment?.reference ?? null,
      duitkuCode,
    },
    items,
    pricing: {
      subtotal: dto.pricing.subtotal,
      discount: dto.pricing.discount_total,
      promoCode: null,
      shippingCost: dto.pricing.shipping_total,
      serviceFee: dto.pricing.service_fee ?? 0,
      insuranceCost: dto.pricing.insurance_fee ?? 0,
      giftBoxCost: dto.pricing.gift_box_fee ?? 0,
      taxCost: dto.pricing.tax_total ?? 0,
      total: dto.pricing.grand_total,
    },
    timeline,
  };
}

export const orderService = {
  async getCheckoutSettings(): Promise<CheckoutFeeSettings> {
    try {
      const res = await apiFetch<{
        success: boolean;
        data?: Partial<CheckoutFeeSettings> | null;
      }>("/settings/checkout");
      if (res?.success && res.data && typeof res.data === "object") {
        return {
          service_fee: Number(res.data.service_fee ?? DEFAULT_CHECKOUT_SETTINGS.service_fee),
          insurance_fee: Number(res.data.insurance_fee ?? DEFAULT_CHECKOUT_SETTINGS.insurance_fee),
          insurance_enabled: Boolean(
            res.data.insurance_enabled ?? DEFAULT_CHECKOUT_SETTINGS.insurance_enabled,
          ),
          gift_box_fee: Number(res.data.gift_box_fee ?? DEFAULT_CHECKOUT_SETTINGS.gift_box_fee),
          gift_box_enabled: Boolean(
            res.data.gift_box_enabled ?? DEFAULT_CHECKOUT_SETTINGS.gift_box_enabled,
          ),
          free_shipping_threshold: Number(
            res.data.free_shipping_threshold ??
              DEFAULT_CHECKOUT_SETTINGS.free_shipping_threshold,
          ),
          default_shipping_fee: Number(
            res.data.default_shipping_fee ?? DEFAULT_CHECKOUT_SETTINGS.default_shipping_fee,
          ),
          tax_percentage: Number(
            res.data.tax_percentage ?? DEFAULT_CHECKOUT_SETTINGS.tax_percentage,
          ),
          cod_fee: Number(res.data.cod_fee ?? DEFAULT_CHECKOUT_SETTINGS.cod_fee),
          cod_enabled: Boolean(
            res.data.cod_enabled ?? DEFAULT_CHECKOUT_SETTINGS.cod_enabled,
          ),
        };
      }
    } catch {
      // Fallback to defaults if Backoffice is unreachable
    }
    return { ...DEFAULT_CHECKOUT_SETTINGS };
  },

  async searchShippingAreas(query: string): Promise<{
    source: "biteship_live" | "unavailable";
    areas: ShippingAreaOption[];
  }> {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return { source: "unavailable", areas: [] };
    }
    try {
      const res = await apiFetch<{
        success: boolean;
        source?: "biteship_live" | "unavailable";
        data?: ShippingAreaOption[];
      }>(`/shipping/areas?q=${encodeURIComponent(trimmed)}`);

      return {
        source: res.source === "biteship_live" ? "biteship_live" : "unavailable",
        areas: Array.isArray(res.data) ? res.data : [],
      };
    } catch {
      return { source: "unavailable", areas: [] };
    }
  },

  async getShippingRates(params: {
    areaId?: string;
    postalCode: string;
    city: string;
    province: string;
    subtotalAfterDiscount: number;
    items: CartItem[];
    freeShippingThreshold?: number;
  }): Promise<ShippingRatesResult> {
    const cleanPostal = params.postalCode.replace(/\D/g, "").slice(0, 5);
    const totalWeightFallback = params.items.reduce(
      (sum, item) => sum + (item.weightGrams ?? 350) * item.quantity,
      0,
    );

    try {
      const res = await apiFetch<{
        success: boolean;
        source?: "biteship_live" | "fallback";
        total_weight_grams?: number;
        free_shipping_applied?: boolean;
        data: BackofficeShippingRateDto[];
      }>("/shipping/rates", {
        method: "POST",
        body: {
          destination_area_id: params.areaId?.trim() || undefined,
          destination_postal_code: cleanPostal || "12730",
          destination_city: params.city,
          destination_province: params.province,
          subtotal: Math.round(params.subtotalAfterDiscount),
          items: params.items.map((i) => ({
            variant_id: i.variantId,
            sku: i.sku,
            weight: i.weightGrams ?? 350,
            quantity: i.quantity,
          })),
        },
      });

      if (res.success && Array.isArray(res.data) && res.data.length > 0) {
        const rateSource =
          res.source === "biteship_live" ? "biteship_live" : "fallback";
        return {
          source: rateSource,
          totalWeightGrams: Number(res.total_weight_grams ?? totalWeightFallback),
          freeShippingApplied: Boolean(res.free_shipping_applied),
          rates: res.data.slice(0, 8).map((rate) => {
            const mappedCode: CourierCode =
              rate.tier === "instant"
                ? "instant_sameday"
                : rate.courier_code === "sicepat"
                  ? rate.tier === "priority"
                    ? "sicepat_best"
                    : "sicepat_reg"
                  : rate.courier_code === "jnt"
                    ? "jnt_ez"
                    : rate.tier === "priority"
                      ? "jne_yes"
                      : "jne_reg";

            return {
              id: rate.id,
              code: mappedCode,
              courierCode: rate.courier_code,
              serviceCode: rate.service_code,
              name: rate.courier,
              service: rate.service,
              etaText: rate.etd.replace(/^Estimasi tiba:\s*/i, ""),
              baseCost: rate.cost,
              originalCost: rate.original_cost,
              isFreeShipping: Boolean(rate.is_free_shipping),
              rateSource,
              jabodetabekOnly: rate.disabled ?? false,
            };
          }),
        };
      }
    } catch {
      // Fallback to local IDR-scaled shipping table if Biteship/Backoffice is unreachable
    }

    const freeThreshold = params.freeShippingThreshold ?? 500000;
    const eligible =
      freeThreshold > 0 && params.subtotalAfterDiscount >= freeThreshold;
    return {
      source: "fallback",
      totalWeightGrams: totalWeightFallback,
      freeShippingApplied: eligible,
      rates: COURIER_OPTIONS.map((opt) => {
        const isFree =
          eligible &&
          (opt.code === "jne_reg" ||
            opt.code === "sicepat_reg" ||
            opt.code === "jnt_ez");
        return {
          ...opt,
          id: `local-${opt.code}`,
          isFreeShipping: isFree,
          rateSource: "fallback",
          baseCost: isFree
            ? 0
            : calculateCourierCost(
                opt.code,
                params.province,
                params.subtotalAfterDiscount,
              ),
        };
      }),
    };
  },

  async getPaymentMethods(amount: number): Promise<PaymentChannelGroup[]> {
    try {
      const res = await apiFetch<{
        success: boolean;
        data: BackofficePaymentMethodDto[];
      }>(`/payments/methods?amount=${Math.max(10000, Math.round(amount))}`);

      if (res.success && Array.isArray(res.data) && res.data.length > 0) {
        const grouped: Record<PaymentCategory, PaymentChannelGroup> = {
          va: {
            category: "va",
            categoryLabel: "Virtual Account (Cek Otomatis)",
            channels: [],
          },
          ewallet: {
            category: "ewallet",
            categoryLabel: "QRIS & E-Wallet",
            channels: [],
          },
          card: {
            category: "card",
            categoryLabel: "Kartu Kredit / Debit",
            channels: [],
          },
          cod: {
            category: "cod",
            categoryLabel: "Bayar di Tempat (COD)",
            channels: [
              {
                id: "cod",
                duitkuCode: "COD",
                label: "Cash on Delivery",
                hint: "Bayar tunai / QR ke kurir",
                fee: 0,
              },
            ],
          },
        };

        for (const m of res.data) {
          const code = (m.code || "").toUpperCase();
          const meta = DUITKU_TO_CHANNEL_META[code];
          if (!meta) continue;
          const bucket = grouped[meta.category];
          if (!bucket.channels.some((c) => c.duitkuCode === code)) {
            bucket.channels.push({
              id: meta.channel,
              duitkuCode: code,
              label: m.name || meta.channel,
              hint: meta.hint,
              fee: Number(m.fee ?? 0),
            });
          }
        }

        const groups = Object.values(grouped).filter(
          (g) => g.channels.length > 0,
        );
        if (groups.length > 0) return groups;
      }
    } catch {
      // Fallback to static channels if Backoffice is offline
    }

    return PAYMENT_CHANNELS.map((group) => ({
      category: group.category,
      categoryLabel: group.categoryLabel,
      channels: group.channels.map((c) => ({
        id: c.id,
        duitkuCode: CHANNEL_TO_DUITKU[c.id] ?? "VC",
        label: c.label,
        hint: c.hint,
        fee: 0,
      })),
    }));
  },

  async validateVoucher(params: {
    code: string;
    subtotal: number;
    shippingCost: number;
    email?: string;
    phone?: string;
  }): Promise<{ valid: boolean; discountAmount: number; message: string }> {
    try {
      const res = await apiFetch<{
        success: boolean;
        message: string;
        data?: { discount_amount?: number } | null;
      }>("/vouchers/validate", {
        method: "POST",
        body: {
          code: params.code.trim().toUpperCase(),
          subtotal: Math.round(params.subtotal),
          shipping_cost: Math.round(params.shippingCost),
          email: params.email || undefined,
          phone: params.phone || undefined,
        },
      });

      return {
        valid: Boolean(res.success),
        discountAmount: Number(res.data?.discount_amount ?? 0),
        message: res.message || "Kode promo valid.",
      };
    } catch (err) {
      return {
        valid: false,
        discountAmount: 0,
        message:
          err instanceof Error ? err.message : "Kode promo tidak valid.",
      };
    }
  },

  async checkout(params: {
    address: IndonesianShippingAddress;
    courierName: string;
    courierCompany?: string;
    courierType?: string;
    shippingCost: number;
    paymentChannel: PaymentChannel;
    duitkuCode?: string;
    paymentChannelLabel: string;
    promoCode?: string | null;
    useInsurance: boolean;
    useGiftBox: boolean;
    items: CartItem[];
    returnUrl?: string;
  }): Promise<{ order: OrderRecord; paymentUrl?: string | null }> {
    const duitkuCode =
      params.duitkuCode || CHANNEL_TO_DUITKU[params.paymentChannel] || "VC";
    const fullLine1 = [
      params.address.streetAddress,
      params.address.subDistrict ? `Kel. ${params.address.subDistrict}` : "",
      params.address.district ? `Kec. ${params.address.district}` : "",
    ]
      .filter(Boolean)
      .join(", ");

    const res = await apiFetch<{
      success: boolean;
      message: string;
      data: BackofficeOrderResourceDto;
      payment?: { payment_url?: string | null };
    }>("/orders/checkout", {
      method: "POST",
      body: {
        customer: {
          name: params.address.recipientName,
          email: params.address.email,
          phone: params.address.phone,
        },
        items: params.items.map((item) => ({
          variant_id: item.variantId,
          sku: item.sku,
          product_name: item.name,
          variant_title: `${item.colorName} - ${item.size}`,
          quantity: item.quantity,
        })),
        payment_method: duitkuCode,
        payment_method_name: params.paymentChannelLabel,
        shipping_address: {
          recipient_name: params.address.recipientName,
          phone: params.address.phone,
          address_line1: fullLine1 || params.address.streetAddress,
          address_line2: params.address.courierNote || null,
          city: params.address.city,
          province: params.address.province,
          postal_code: params.address.postalCode,
          area_id: params.address.areaId || undefined,
          courier_name: params.courierName,
        },
        courier_company: params.courierCompany || undefined,
        courier_type: params.courierType || undefined,
        shipping_total: Math.round(params.shippingCost),
        service_fee:
          1000 +
          (params.useInsurance ? INSURANCE_FEE : 0) +
          (params.useGiftBox ? GIFT_BOX_FEE : 0),
        use_insurance: params.useInsurance,
        use_gift_box: params.useGiftBox,
        voucher_code: params.promoCode || undefined,
        return_url: params.returnUrl || undefined,
        notes:
          [
            params.useInsurance ? "Asuransi Pengiriman" : "",
            params.useGiftBox ? "Gift Hardbox" : "",
            params.address.courierNote || "",
          ]
            .filter(Boolean)
            .join(" | ") || undefined,
      },
    });

    const order = mapBackofficeOrderToRecord(res.data, params.items);
    return {
      order,
      paymentUrl:
        res.payment?.payment_url ?? res.data.payment?.payment_url ?? null,
    };
  },

  async getOrder(orderNumber: string): Promise<OrderRecord> {
    const res = await apiFetch<{
      success: boolean;
      data: BackofficeOrderResourceDto;
    }>(`/orders/${encodeURIComponent(orderNumber)}`);
    return mapBackofficeOrderToRecord(res.data);
  },

  async checkPaymentStatus(orderNumber: string): Promise<{
    paymentStatus: string;
    orderStatus: string;
    paymentUrl?: string | null;
  }> {
    const res = await apiFetch<{
      success: boolean;
      data: {
        payment_status: string;
        order_status: string;
        payment_url?: string | null;
      };
    }>(`/payments/status/${encodeURIComponent(orderNumber)}`);

    return {
      paymentStatus: res.data.payment_status,
      orderStatus: res.data.order_status,
      paymentUrl: res.data.payment_url ?? null,
    };
  },

  async createPaymentInvoice(params: {
    orderNumber: string;
    duitkuCode?: string;
    returnUrl?: string;
  }): Promise<{ paymentUrl?: string | null; vaNumber?: string | null }> {
    const res = await apiFetch<{
      success: boolean;
      data: {
        payment_url?: string | null;
        va_number?: string | null;
      };
    }>("/payments/invoice", {
      method: "POST",
      body: {
        order_number: params.orderNumber,
        payment_method: params.duitkuCode || "VC",
        return_url: params.returnUrl || undefined,
      },
    });
    return {
      paymentUrl: res.data?.payment_url ?? null,
      vaNumber: res.data?.va_number ?? null,
    };
  },
};
