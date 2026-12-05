import { Suspense } from "react";
import { AccountPortalView } from "@/components/member/account-portal-view";

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center font-mono text-xs uppercase tracking-widest text-muted">
          Memuat Portal Member...
        </div>
      }
    >
      <AccountPortalView />
    </Suspense>
  );
}
