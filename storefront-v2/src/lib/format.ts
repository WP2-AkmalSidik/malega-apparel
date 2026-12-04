export type SupportedCurrency = "IDR" | "USD";

export function getCurrencySymbol(currency: SupportedCurrency = "IDR"): string {
  return currency === "IDR" ? "Rp" : "$";
}

export function formatPriceNumber(
  amount: number,
  currency: SupportedCurrency = "IDR",
): string {
  if (currency === "IDR") {
    return new Intl.NumberFormat("id-ID", {
      maximumFractionDigits: 0,
    }).format(Math.round(amount));
  }
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatPrice(
  amount: number,
  currency: SupportedCurrency = "IDR",
): string {
  const num = formatPriceNumber(amount, currency);
  return currency === "IDR" ? `Rp ${num}` : `$${num}`;
}
