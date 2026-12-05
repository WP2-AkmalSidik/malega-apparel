"use client";

import { useEffect } from "react";
import { MemberAuthPanel } from "@/components/member/member-auth-panel";

interface MemberAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: "login" | "register";
  onAuthenticated?: () => void;
}

export function MemberAuthModal({
  isOpen,
  onClose,
  initialMode = "login",
  onAuthenticated,
}: MemberAuthModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-80 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Member Sign In or Register"
    >
      <div
        className="absolute inset-0 bg-ink/55 backdrop-blur-xs"
        onClick={onClose}
      />

      <div className="relative z-10 max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-gold-deep/40 bg-wall-highlight p-6 shadow-2xl sm:p-7">
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup jendela login"
          className="absolute top-4 right-4 grid h-9 w-9 place-items-center rounded-full border border-ink/15 bg-wall text-ink transition-colors hover:bg-gold-soft"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path
              d="M6 6l12 12M18 6L6 18"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </button>

        <MemberAuthPanel
          initialMode={initialMode}
          compact
          onSuccess={() => {
            onAuthenticated?.();
            onClose();
          }}
        />
      </div>
    </div>
  );
}
