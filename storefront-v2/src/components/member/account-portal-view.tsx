"use client";

import dynamic from "next/dynamic";
import { StorefrontHeader } from "@/components/shared/storefront-header";
import { useViewportMode } from "@/hooks/use-viewport";

function AccountSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 md:px-8">
      <div className="h-48 animate-pulse rounded-3xl border border-gold-deep/20 bg-wall-highlight/70" />
      <div className="mt-5 h-64 animate-pulse rounded-3xl border border-ink/10 bg-wall-highlight/50" />
    </div>
  );
}

const DesktopAccountPortal = dynamic(
  () =>
    import("@/components/member/desktop/desktop-account-portal").then(
      (mod) => mod.DesktopAccountPortal,
    ),
  {
    ssr: false,
    loading: () => <AccountSkeleton />,
  },
);

const MobileAccountPortal = dynamic(
  () =>
    import("@/components/member/mobile/mobile-account-portal").then(
      (mod) => mod.MobileAccountPortal,
    ),
  {
    ssr: false,
    loading: () => <AccountSkeleton />,
  },
);

export function AccountPortalView() {
  const viewport = useViewportMode();

  return (
    <div className="min-h-screen w-full">
      <StorefrontHeader showCategories={false} />
      {viewport === null ? (
        <AccountSkeleton />
      ) : viewport === "mobile" ? (
        <MobileAccountPortal />
      ) : (
        <DesktopAccountPortal />
      )}
    </div>
  );
}
