"use client";

import Link from "next/link";
import { useState } from "react";
import {
  useMember,
  useMembershipTiers,
  usePublicVouchers,
} from "@/hooks/use-member";
import { formatPrice } from "@/lib/format";

interface MemberVouchersPanelProps {
  subtotal?: number;
  appliedCode?: string | null;
  onSelectVoucher?: (code: string) => void;
  onRequestAuth?: () => void;
  showTiers?: boolean;
  compact?: boolean;
}

export function MemberVouchersPanel({
  subtotal = 0,
  appliedCode = null,
  onSelectVoucher,
  onRequestAuth,
  showTiers = true,
  compact = false,
}: MemberVouchersPanelProps) {
  const { isAuthenticated, customer } = useMember();
  const { data: vouchers = [], isLoading: loadingVouchers } =
    usePublicVouchers();
  const { data: tiers = [] } = useMembershipTiers();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const handleCopy = (code: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 1800);
  };

  return (
    <div className="space-y-6">
      {/* 1. Active Member & Public Vouchers */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold-deep">
              Privilege &amp; Kupon Diskon
            </span>
            <h3 className="font-serif text-xl text-ink sm:text-2xl">
              Voucher Tersedia
            </h3>
          </div>
          {!isAuthenticated && (
            <button
              type="button"
              onClick={onRequestAuth}
              className="rounded-full border border-gold-deep/45 bg-gold-soft px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-ink transition-colors hover:bg-gold"
            >
              Masuk untuk Voucher Member
            </button>
          )}
        </div>

        {loadingVouchers ? (
          <div className="rounded-2xl border border-ink/10 bg-wall-highlight/60 p-6 text-center font-mono text-xs text-muted">
            Memuat daftar voucher dari server...
          </div>
        ) : vouchers.length === 0 ? (
          <div className="rounded-2xl border border-ink/10 bg-wall-highlight/60 p-6 text-center text-xs text-muted">
            Belum ada voucher aktif yang dipublikasikan saat ini.
          </div>
        ) : (
          <div
            className={
              compact
                ? "space-y-2.5"
                : "grid grid-cols-1 gap-3.5 md:grid-cols-2"
            }
          >
            {vouchers.map((v) => {
              const isApplied =
                appliedCode?.toUpperCase() === v.code.toUpperCase();
              const meetsMinSpend =
                subtotal === 0 || v.min_spend === 0 || subtotal >= v.min_spend;
              const isUsable = v.eligible && meetsMinSpend;

              return (
                <div
                  key={v.code}
                  className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 transition-all ${
                    isApplied
                      ? "border-gold-deep bg-gold-soft ring-1 ring-gold-deep"
                      : isUsable
                        ? "border-[#dcd6cb] bg-wall-highlight/90 hover:border-gold-deep/60"
                        : "border-dashed border-ink/15 bg-wall/70 opacity-85"
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-ink px-2.5 py-0.5 font-mono text-[11px] font-semibold tracking-wider text-gold-light">
                        {v.code}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {v.is_member_only && (
                          <span className="rounded-full border border-gold-deep/40 bg-gold-soft px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-gold-deep">
                            {v.required_tier_name
                              ? `Tier ${v.required_tier_name}`
                              : "Member Only"}
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider ${
                            v.eligible
                              ? "bg-emerald-900/10 text-emerald-800"
                              : "bg-ink/10 text-muted"
                          }`}
                        >
                          {v.eligible ? "Aktif" : "Terkunci"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-baseline justify-between gap-2 pt-0.5">
                      <p className="font-serif text-lg leading-snug text-ink">
                        {v.title}
                      </p>
                      <span className="shrink-0 font-mono text-xs font-semibold text-gold-deep">
                        {v.formatted_discount}
                      </span>
                    </div>

                    {v.description && (
                      <p className="text-xs leading-relaxed text-muted">
                        {v.description}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 font-mono text-[10px] text-muted">
                      <span>
                        Min. belanja:{" "}
                        {v.min_spend > 0
                          ? formatPrice(v.min_spend, "IDR")
                          : "Tanpa minimal"}
                      </span>
                      {v.max_discount ? (
                        <span>
                          Maks. diskon: {formatPrice(v.max_discount, "IDR")}
                        </span>
                      ) : null}
                    </div>

                    {!v.eligible && v.ineligible_reason && (
                      <p className="rounded-xl bg-ink/5 px-2.5 py-1.5 text-[11px] text-ink/80">
                        {v.ineligible_reason}
                      </p>
                    )}

                    {v.eligible && subtotal > 0 && !meetsMinSpend && (
                      <p className="rounded-xl bg-amber-900/10 px-2.5 py-1.5 text-[11px] text-amber-950">
                        Tambah belanja{" "}
                        {formatPrice(v.min_spend - subtotal, "IDR")} lagi untuk
                        memakai kupon ini.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-ink/12 pt-2.5">
                    <button
                      type="button"
                      onClick={() => handleCopy(v.code)}
                      className="rounded-full border border-ink/15 bg-wall px-3 py-1 font-mono text-[11px] text-ink transition-colors hover:bg-gold-soft"
                    >
                      {copiedCode === v.code ? "Tersalin ✓" : "Salin Kode"}
                    </button>

                    {onSelectVoucher ? (
                      !v.eligible && !isAuthenticated && onRequestAuth ? (
                        <button
                          type="button"
                          onClick={onRequestAuth}
                          className="rounded-full bg-ink px-3.5 py-1 font-mono text-[11px] font-semibold text-gold-light transition-opacity hover:opacity-90"
                        >
                          Masuk untuk Pakai
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!isUsable || isApplied}
                          onClick={() => onSelectVoucher(v.code)}
                          className="rounded-full bg-ink px-3.5 py-1 font-mono text-[11px] font-semibold text-gold-light transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {isApplied ? "Terpasang ✓" : "Pakai Voucher"}
                        </button>
                      )
                    ) : (
                      <Link
                        href={`/checkout?promo=${encodeURIComponent(v.code)}`}
                        className="rounded-full bg-ink px-3.5 py-1 font-mono text-[11px] font-semibold text-gold-light transition-opacity hover:opacity-90"
                      >
                        Pakai di Checkout &rarr;
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. Membership Tiers Progression & Exclusive Perks */}
      {showTiers && tiers.length > 0 && (
        <div className="space-y-3 border-t border-dashed border-ink/15 pt-5">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-gold-deep">
              Tingkatan Loyalitas
            </span>
            <h3 className="font-serif text-xl text-ink sm:text-2xl">
              Program Keanggotaan Malega
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
            {tiers.map((tier) => {
              const isCurrent =
                isAuthenticated &&
                customer?.membership_tier.toLowerCase() ===
                  tier.name.toLowerCase();

              return (
                <div
                  key={tier.id}
                  className={`flex flex-col justify-between rounded-2xl border p-4 ${
                    isCurrent
                      ? "border-gold-deep bg-gold-soft/70 ring-1 ring-gold-deep"
                      : "border-[#dcd6cb] bg-wall-highlight/85"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-gold-deep">
                        {tier.badge_text || tier.name}
                      </span>
                      {isCurrent && (
                        <span className="rounded-full bg-ink px-2 py-0.5 font-mono text-[10px] text-gold-light">
                          Tier Anda
                        </span>
                      )}
                    </div>

                    <p className="mt-1 font-serif text-2xl text-ink">
                      {tier.discount_label || tier.name}
                    </p>
                    <p className="font-mono text-[11px] text-muted">
                      Min. belanja: {tier.formatted_min_spend}
                    </p>

                    {tier.description && (
                      <p className="mt-2 text-xs leading-relaxed text-muted">
                        {tier.description}
                      </p>
                    )}

                    {tier.perks?.length > 0 && (
                      <ul className="mt-3 space-y-1.5 border-t border-dashed border-ink/12 pt-3 text-xs text-ink/85">
                        {tier.perks.map((perk, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-deep" />
                            <span>
                              <strong className="font-medium text-ink">
                                {perk.title}
                              </strong>
                              {perk.desc ? ` — ${perk.desc}` : ""}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {tier.voucher && (
                    <div className="mt-4 flex items-center justify-between rounded-xl border border-ink/10 bg-wall px-3 py-2 font-mono text-[11px]">
                      <span className="text-muted">Kode Tier:</span>
                      <span className="font-semibold text-ink">
                        {tier.voucher.code}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
