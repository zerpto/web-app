"use client";

import { useQuery } from "@tanstack/react-query";

/** Aging buckets, oldest last: not yet due, then days past the due date. */
export const AGING_BUCKETS = ["current", "d1_30", "d31_60", "d61_90", "d90plus"] as const;
export type AgingBucket = (typeof AGING_BUCKETS)[number];

/** Order-to-pay (vendors) / order-to-cash (customers) steps, in order. The labels differ per kind. */
export const FUNNEL_STEPS = ["ordered", "fulfilled", "invoiced", "paid"] as const;
export type FunnelStep = (typeof FUNNEL_STEPS)[number];

/** Amounts are decimal strings in the tenant's base currency. */
export type PartyInsights = {
  /** Last 12 months, oldest first. `month` is the first day of the month. */
  monthly: { month: Date; billed: string; paid: string }[];
  aging: { bucket: AgingBucket; amount: string }[];
  funnel: { step: FunnelStep; amount: string }[];
  kpis: { outstanding: string; overdue: string; billed: string; paid: string };
  /** True while the numbers are made up (see `buildMockInsights`). */
  sample: boolean;
};

export type InsightsKind = "ap" | "ar";

function seedFrom(text: string) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Small deterministic PRNG: the same party id always gives the same numbers. */
function random(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const money = (value: number) => String(Math.round(value / 1000) * 1000);

/**
 * MOCK data for the vendor and customer page insights. Replace the body (not the shape) with real
 * aggregation of `/v1/ap/*` + `/v1/purchasing/orders` (vendors) or `/v1/ar/*` + `/v1/sales/orders` (customers):
 *  - billed: posted, partly paid and paid invoices, by `invoiceDate` month; paid: payments by `paymentDate` month
 *  - aging: `amountDue` of open invoices by days past `dueDate`
 *  - funnel: ordered -> received/delivered -> billed/invoiced -> paid amounts
 */
export function buildMockInsights(
  kind: InsightsKind,
  partyId: string,
  now = new Date(),
): PartyInsights {
  const rand = random(seedFrom(`${kind}:${partyId}`));
  const scale = 12_000_000 + rand() * 60_000_000;

  const monthly = Array.from({ length: 12 }, (_, index) => {
    const month = new Date(now.getFullYear(), now.getMonth() - (11 - index), 1);
    const billed = scale * (0.35 + rand() * 1.1);
    // Payments follow the bills, a little behind.
    const paid = scale * (0.25 + rand() * 1.0);
    return { month, billed: money(billed), paid: money(paid) };
  });
  const billedTotal = monthly.reduce((sum, m) => sum + Number(m.billed), 0);
  const paidTotal = monthly.reduce((sum, m) => sum + Number(m.paid), 0);

  const open = Math.max(scale * 0.6, billedTotal - paidTotal * 0.92);
  const weights = [0.42, 0.26, 0.15, 0.1, 0.07].map((w) => w * (0.7 + rand() * 0.6));
  const weightSum = weights.reduce((a, b) => a + b, 0);
  const aging = AGING_BUCKETS.map((bucket, index) => ({
    bucket,
    amount: money((open * weights[index]) / weightSum),
  }));

  const ordered = billedTotal * (1.12 + rand() * 0.2);
  const received = ordered * (0.86 + rand() * 0.1);
  const billed = Math.min(received, billedTotal * (0.98 + rand() * 0.05));
  const paid = Math.min(billed, paidTotal);
  const funnel = [ordered, received, billed, paid].map((amount, index) => ({
    step: FUNNEL_STEPS[index],
    amount: money(amount),
  }));

  const outstanding = aging.reduce((sum, a) => sum + Number(a.amount), 0);
  const overdue = aging
    .filter((a) => a.bucket !== "current")
    .reduce((sum, a) => sum + Number(a.amount), 0);

  return {
    monthly,
    aging,
    funnel,
    kpis: {
      outstanding: money(outstanding),
      overdue: money(overdue),
      billed: money(billedTotal),
      paid: money(paidTotal),
    },
    sample: true,
  };
}

/** The numbers behind the vendor / customer page insights band. Mock for now; see `buildMockInsights`. */
export function usePartyInsights(kind: InsightsKind, partyId: string) {
  return useQuery({
    queryKey: ["mock", "party-insights", kind, partyId],
    queryFn: async () => {
      // A short wait so loading states are real while the data is made up.
      await new Promise((resolve) => setTimeout(resolve, 350));
      return buildMockInsights(kind, partyId);
    },
    staleTime: Number.POSITIVE_INFINITY,
  });
}
