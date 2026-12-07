"use client";

import { useEffect, useRef, useState } from "react";
import { orderService } from "@/services/order-service";
import type { ShippingAreaOption } from "@/types/order";

interface BiteshipAreaPickerProps {
  areaId?: string;
  postalCode?: string;
  onSelectArea: (area: ShippingAreaOption) => void;
  compact?: boolean;
}

export function BiteshipAreaPicker({
  areaId,
  postalCode,
  onSelectArea,
  compact = false,
}: BiteshipAreaPickerProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<ShippingAreaOption[]>([]);
  const [source, setSource] = useState<"biteship_live" | "unavailable">(
    "biteship_live",
  );
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      const res = await orderService.searchShippingAreas(trimmed);
      if (cancelled) return;
      setResults(res.areas);
      setSource(res.source);
      setLoading(false);
      setOpen(true);
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const hasVerifiedPostal = /^\d{5}$/.test((postalCode ?? "").trim());

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <label className="font-mono text-[10px] uppercase tracking-wider text-gold-deep sm:text-[11px]">
          Cari Area / Kecamatan / Kode Pos (Auto-Fill Biteship)
        </label>
        {areaId ? (
          <span className="rounded-full bg-emerald-900/10 px-2.5 py-0.5 font-mono text-[10px] font-medium text-emerald-900">
            Terhubung Kurir · {postalCode || areaId}
          </span>
        ) : hasVerifiedPostal ? (
          <span className="rounded-full bg-gold-soft px-2.5 py-0.5 font-mono text-[10px] font-medium text-ink">
            Kode Pos {postalCode} Siap Hitung Ongkir
          </span>
        ) : null}
      </div>

      <div className="relative">
        <input
          type="search"
          value={query}
          onFocus={() => {
            if (results.length > 0) setOpen(true);
          }}
          onChange={(e) => {
            const next = e.target.value;
            setQuery(next);
            if (next.trim().length < 2) {
              setResults([]);
              setLoading(false);
              setOpen(false);
            } else {
              setLoading(true);
            }
          }}
          placeholder="Ketik kecamatan/kelurahan/kode pos (mis: Tamansari atau 46196)..."
          className={
            compact
              ? "h-11 w-full rounded-xl border border-gold-deep/40 bg-wall px-3.5 pr-10 text-sm text-ink placeholder:text-muted focus:border-gold-deep focus:outline-none focus:ring-2 focus:ring-gold/25"
              : "h-12 w-full rounded-2xl border border-gold-deep/40 bg-wall px-4 pr-10 text-base text-ink placeholder:text-muted focus:border-gold-deep focus:outline-none focus:ring-2 focus:ring-gold/25 sm:h-11 sm:rounded-xl sm:px-3.5 sm:text-sm"
          }
        />
        {loading && (
          <span className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 font-mono text-[10px] text-muted">
            ...
          </span>
        )}
      </div>

      {open && query.trim().length >= 2 && (
        <div className="absolute right-0 left-0 z-30 mt-1 max-h-60 overflow-y-auto rounded-2xl border border-gold-deep/40 bg-wall-highlight p-1.5 shadow-xl">
          {loading ? (
            <p className="px-3 py-2.5 font-mono text-xs text-muted">
              Mencari area kurir Biteship...
            </p>
          ) : results.length > 0 ? (
            results.map((area) => (
              <button
                key={area.area_id}
                type="button"
                onClick={() => {
                  onSelectArea(area);
                  setQuery("");
                  setOpen(false);
                }}
                className="flex w-full items-start justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors hover:bg-gold-soft"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-ink">
                    {area.sub_district ? `${area.sub_district}, ` : ""}
                    {area.district}
                  </p>
                  <p className="truncate font-mono text-[10px] text-muted">
                    {area.city}, {area.province}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-ink px-2 py-0.5 font-mono text-[10px] font-semibold text-gold-light">
                  {area.postal_code}
                </span>
              </button>
            ))
          ) : (
            <p className="px-3 py-2 text-[11px] leading-relaxed text-muted">
              {source === "unavailable"
                ? "Pencarian area Biteship sedang offline. Lanjutkan pilih Provinsi, Kota, dan 5 digit Kode Pos di bawah — tarif tetap dihitung otomatis."
                : "Area tidak ditemukan. Silakan coba kata kunci lain atau isi manual di bawah."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
