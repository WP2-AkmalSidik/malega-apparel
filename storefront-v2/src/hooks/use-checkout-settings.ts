"use client";

import { useQuery } from "@tanstack/react-query";
import { orderService } from "@/services/order-service";
import type { CheckoutFeeSettings } from "@/types/order";

export const FALLBACK_CHECKOUT_SETTINGS: CheckoutFeeSettings = {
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

export function useCheckoutSettings(): CheckoutFeeSettings {
  const query = useQuery<CheckoutFeeSettings>({
    queryKey: ["checkout-settings"],
    queryFn: () => orderService.getCheckoutSettings(),
    staleTime: 60_000,
    placeholderData: FALLBACK_CHECKOUT_SETTINGS,
  });

  return {
    ...FALLBACK_CHECKOUT_SETTINGS,
    ...(query.data ?? {}),
  };
}
