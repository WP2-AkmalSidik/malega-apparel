import type { MembershipTierInfo } from "@/types/member";

export interface TierProgressSummary {
  currentTierName: string;
  nextTierLabel: string;
  remainingSpend: number;
  progressPercent: number;
}

export function computeTierProgress(
  spend: number,
  currentTierName: string,
  tiers: MembershipTierInfo[],
): TierProgressSummary {
  let nextTierLabel = "Tier Tertinggi";
  let remainingSpend = 0;
  let progressPercent = 100;

  if (tiers.length > 0) {
    const idx = tiers.findIndex(
      (t) => t.name.toLowerCase() === currentTierName.toLowerCase(),
    );
    if (idx !== -1 && idx < tiers.length - 1) {
      const next = tiers[idx + 1];
      const prevMin = tiers[idx].min_spend;
      const span = Math.max(1, next.min_spend - prevMin);
      nextTierLabel = next.name;
      remainingSpend = Math.max(0, next.min_spend - spend);
      progressPercent = Math.min(
        100,
        Math.max(0, Math.round(((spend - prevMin) / span) * 100)),
      );
    }
  } else if (currentTierName === "Silver") {
    nextTierLabel = "Gold";
    remainingSpend = Math.max(0, 500000 - spend);
    progressPercent = Math.min(100, Math.round((spend / 500000) * 100));
  } else if (currentTierName === "Gold") {
    nextTierLabel = "VIP Platinum";
    remainingSpend = Math.max(0, 1500000 - spend);
    progressPercent = Math.min(
      100,
      Math.max(0, Math.round(((spend - 500000) / 1000000) * 100)),
    );
  }

  return {
    currentTierName,
    nextTierLabel,
    remainingSpend,
    progressPercent,
  };
}
