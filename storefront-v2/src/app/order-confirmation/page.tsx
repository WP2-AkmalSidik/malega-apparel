"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";

function OrderConfirmationRedirectInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const orderNo =
      searchParams.get("order_number") ||
      searchParams.get("merchantOrderId") ||
      searchParams.get("orderId");

    if (orderNo) {
      router.replace(`/orders/${encodeURIComponent(orderNo)}?placed=1`);
    } else {
      router.replace("/orders");
    }
  }, [router, searchParams]);

  return (
    <div className="flex min-h-screen items-center justify-center font-mono text-xs uppercase tracking-widest text-muted">
      Mengalihkan ke Detail Pesanan...
    </div>
  );
}

export default function OrderConfirmationRedirectPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center font-mono text-xs uppercase tracking-widest text-muted">
          Memuat Konfirmasi...
        </div>
      }
    >
      <OrderConfirmationRedirectInner />
    </Suspense>
  );
}
