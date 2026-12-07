"use client";

import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { AddToBagFeedback } from "@/components/shared/add-to-bag-feedback";
import { CartDrawer } from "@/components/shared/cart-drawer";
import { useMember } from "@/hooks/use-member";
import { useCartStore } from "@/stores/cart-store";

export type CategoryFilter = "all" | "tees" | "shirts" | "knitwear" | "fleece";

const CATEGORIES: Array<{ value: CategoryFilter; label: string }> = [
  { value: "all", label: "Semua" },
  { value: "tees", label: "Tees" },
  { value: "shirts", label: "Shirts" },
  { value: "knitwear", label: "Knitwear" },
  { value: "fleece", label: "Fleece" },
];

interface StorefrontHeaderProps {
  category?: CategoryFilter;
  onCategoryChange?: (category: CategoryFilter) => void;
  showCategories?: boolean;
}

const emptySubscribe = () => () => {};

export function StorefrontHeader({
  category = "all",
  onCategoryChange,
  showCategories = true,
}: StorefrontHeaderProps) {
  const items = useCartStore((s) => s.items);
  const openDrawer = useCartStore((s) => s.openDrawer);
  const { isAuthenticated, customer } = useMember();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const totalQty = mounted
    ? items.reduce((sum, item) => sum + item.quantity, 0)
    : 0;
  const memberFirstName = customer?.name?.trim().split(/\s+/)[0] || "Akun";

  return (
    <>
      <header className="sticky top-0 z-30 w-full border-b border-gold/20 bg-ink/94 text-wall backdrop-blur-md">
        {/* Primary Topbar */}
        <div className="mx-auto flex h-12 w-full max-w-6xl items-center justify-between gap-3 px-4 md:h-14 md:px-8">
          <Link
            href="/"
            className="flex shrink-0 items-center transition-opacity hover:opacity-85"
            aria-label="Malega Apparel Home"
          >
            <Image
              src="/images/malega-brand.png"
              alt="Malega Apparel"
              width={1911}
              height={459}
              priority
              className="h-6 w-auto object-contain md:h-7"
            />
          </Link>

          {/* Desktop Minimal Category Navigation */}
          {showCategories && onCategoryChange && (
            <nav
              aria-label="Product categories"
              className="hidden items-center gap-1 md:flex"
            >
              {CATEGORIES.map((cat) => {
                const active = category === cat.value;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => onCategoryChange(cat.value)}
                    className={`relative rounded-full px-3 py-1.5 text-[13px] font-medium tracking-tight transition-colors ${
                      active
                        ? "bg-white/10 text-gold-light"
                        : "text-wall/65 hover:text-wall"
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Minimal Icon-Led Action Controls */}
          <div className="flex items-center gap-1 sm:gap-1.5">
            <Link
              href="/orders"
              aria-label="Lacak Pesanan"
              title="Lacak Pesanan"
              className="inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium text-wall/75 transition-colors hover:bg-white/10 hover:text-wall"
            >
              <svg
                viewBox="0 0 24 24"
                width="15"
                height="15"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                aria-hidden="true"
              >
                <path
                  d="M21 8.5V16a2 2 0 0 1-1.1 1.79l-7 3.5a2 2 0 0 1-1.8 0l-7-3.5A2 2 0 0 1 3 16V8.5M21 8.5l-9 4.5-9-4.5M21 8.5l-9-4.5-9 4.5M12 13v8.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="hidden sm:inline">Lacak</span>
            </Link>

            <Link
              href="/account"
              aria-label={
                isAuthenticated
                  ? `Akun member ${customer?.name}`
                  : "Masuk atau daftar member"
              }
              title={isAuthenticated ? customer?.name : "Akun Member"}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium transition-colors ${
                isAuthenticated
                  ? "border border-gold/35 bg-gold/12 text-gold-light hover:bg-gold/20"
                  : "text-wall/75 hover:bg-white/10 hover:text-wall"
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                width="15"
                height="15"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                aria-hidden="true"
              >
                <circle cx="12" cy="8.5" r="3.5" />
                <path
                  d="M5.5 19.5a6.5 6.5 0 0 1 13 0"
                  strokeLinecap="round"
                />
              </svg>
              {isAuthenticated ? (
                <span className="max-w-[68px] truncate">{memberFirstName}</span>
              ) : (
                <span className="hidden sm:inline">Masuk</span>
              )}
            </Link>

            <button
              id="mlg-header-bag-btn"
              type="button"
              onClick={openDrawer}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-gold/35 bg-white/6 px-2.5 text-xs font-semibold text-wall transition-all hover:border-gold hover:bg-gold/15 sm:px-3"
              aria-label={`Shopping bag with ${totalQty} items`}
            >
              <svg
                viewBox="0 0 24 24"
                width="15"
                height="15"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                aria-hidden="true"
              >
                <path
                  d="M6.5 8h11l1 12h-13l1-12z"
                  strokeLinejoin="round"
                />
                <path d="M9 8a3 3 0 0 1 6 0" strokeLinecap="round" />
              </svg>
              <span className="hidden sm:inline">Bag</span>
              <span
                className={`inline-flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1 text-[10px] font-semibold tabular-nums transition-colors ${
                  totalQty > 0
                    ? "bg-gold text-ink"
                    : "bg-white/15 text-wall/90"
                }`}
              >
                {totalQty}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Minimal Underline Category Bar */}
        {showCategories && onCategoryChange && (
          <nav
            aria-label="Product categories mobile"
            className="flex items-center justify-between gap-2 overflow-x-auto border-t border-white/8 px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:hidden"
          >
            {CATEGORIES.map((cat) => {
              const active = category === cat.value;
              return (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => onCategoryChange(cat.value)}
                  className={`relative shrink-0 py-2 text-xs font-medium transition-colors ${
                    active ? "text-gold-light" : "text-wall/60 hover:text-wall"
                  }`}
                >
                  <span>{cat.label}</span>
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-gold" />
                  )}
                </button>
              );
            })}
          </nav>
        )}
      </header>
      <CartDrawer />
      <AddToBagFeedback />
    </>
  );
}
