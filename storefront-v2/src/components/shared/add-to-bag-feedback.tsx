"use client";

import { useEffect, useRef, useState } from "react";
import { useCartStore } from "@/stores/cart-store";

export function AddToBagFeedback() {
  const flyEvent = useCartStore((s) => s.flyEvent);
  const clearFlyEvent = useCartStore((s) => s.clearFlyEvent);
  const openDrawer = useCartStore((s) => s.openDrawer);

  const [toastLabel, setToastLabel] = useState<string | null>(null);
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!flyEvent) return;

    const currentId = flyEvent.id;
    const bagBtn = document.getElementById("mlg-header-bag-btn");

    const pulseBagButton = () => {
      if (!bagBtn) return;
      bagBtn.animate(
        [
          { transform: "scale(1)", boxShadow: "0 0 0 0 rgba(213, 181, 118, 0.7)" },
          { transform: "scale(1.12)", boxShadow: "0 0 0 10px rgba(213, 181, 118, 0)" },
          { transform: "scale(0.97)" },
          { transform: "scale(1)", boxShadow: "0 0 0 0 rgba(213, 181, 118, 0)" },
        ],
        { duration: 420, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
      );
    };

    const showToast = () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
      setToastLabel(flyEvent.label);
      setToastVisible(true);
      toastTimerRef.current = setTimeout(() => {
        setToastVisible(false);
        hideTimerRef.current = setTimeout(() => setToastLabel(null), 260);
      }, 2600);
    };

    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (!reduceMotion && flyEvent.fromRect && bagBtn && flyEvent.imageUrl) {
      const targetRect = bagBtn.getBoundingClientRect();
      const src = flyEvent.fromRect;

      const startSize = Math.min(88, Math.max(52, src.width * 0.28));
      const startX = src.left + src.width / 2 - startSize / 2;
      const startY = src.top + src.height * 0.28 - startSize / 2;
      const endX = targetRect.left + targetRect.width / 2 - startSize / 2;
      const endY = targetRect.top + targetRect.height / 2 - startSize / 2;
      const dx = endX - startX;
      const dy = endY - startY;

      const flyer = document.createElement("div");
      flyer.setAttribute("aria-hidden", "true");
      flyer.style.cssText = [
        "position:fixed",
        `left:${startX}px`,
        `top:${startY}px`,
        `width:${startSize}px`,
        `height:${startSize}px`,
        "z-index:90",
        "pointer-events:none",
        "border-radius:16px",
        "background:rgba(245, 241, 232, 0.94)",
        "border:1px solid rgba(169, 135, 71, 0.55)",
        "box-shadow:0 14px 32px rgba(22, 22, 20, 0.22)",
        "padding:6px",
        "display:flex",
        "align-items:center",
        "justify-content:center",
        "will-change:transform,opacity",
      ].join(";");

      const img = document.createElement("img");
      img.src = flyEvent.imageUrl;
      img.alt = "";
      img.style.cssText = "width:100%;height:100%;object-fit:contain;";
      flyer.appendChild(img);
      document.body.appendChild(flyer);

      const anim = flyer.animate(
        [
          { transform: "translate3d(0,0,0) scale(1) rotate(0deg)", opacity: 0.98 },
          {
            transform: `translate3d(${dx * 0.5}px, ${Math.min(0, dy * 0.5) - 42}px, 0) scale(0.72) rotate(-8deg)`,
            opacity: 0.95,
            offset: 0.52,
          },
          {
            transform: `translate3d(${dx}px, ${dy}px, 0) scale(0.2) rotate(6deg)`,
            opacity: 0.15,
          },
        ],
        {
          duration: 540,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
          fill: "forwards",
        },
      );

      anim.onfinish = () => {
        flyer.remove();
        pulseBagButton();
        showToast();
        clearFlyEvent(currentId);
      };
    } else {
      pulseBagButton();
      showToast();
      clearFlyEvent(currentId);
    }
  }, [clearFlyEvent, flyEvent]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, []);

  if (!toastLabel) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed top-16 inset-x-4 z-80 flex items-center justify-between gap-3 rounded-full border border-gold/50 bg-ink px-4 py-2.5 text-wall shadow-2xl transition-all duration-300 md:inset-x-auto md:top-20 md:right-8 md:max-w-md ${
        toastVisible
          ? "translate-y-0 opacity-100"
          : "pointer-events-none -translate-y-2 opacity-0"
      }`}
    >
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-gold text-ink">
        <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
          <path
            d="M5 12.5l4.2 4.2L19 7"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <span className="truncate font-mono text-xs text-wall">
        Ditambahkan · <strong className="font-semibold text-gold-light">{toastLabel}</strong>
      </span>
      <button
        type="button"
        onClick={() => {
          setToastVisible(false);
          openDrawer();
        }}
        className="shrink-0 rounded-full border border-gold/40 bg-gold/15 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-gold-light transition-colors hover:bg-gold hover:text-ink"
      >
        Lihat Bag
      </button>
    </div>
  );
}
