import { useFormatter } from "next-intl";
import { useCallback } from "react";
import type { BillingCycle } from "@/lib/api/billing-api";
import type { components } from "@/lib/api/schema";

type Plan = components["schemas"]["Plan"];
type PlanPrice = components["schemas"]["PlanPrice"];

/**
 * Formats API money (decimal strings) for display, e.g. "Rp 1.500.000" or "Rp 12.500,50".
 * Whole amounts drop the ",00". Display only: never do arithmetic on the formatted value.
 */
export function useFormatMoney() {
  const format = useFormatter();
  return useCallback(
    (amount: string | number, currency: string) => {
      const value = Number(amount);
      return format.number(value, {
        style: "currency",
        currency,
        minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
        maximumFractionDigits: 2,
      });
    },
    [format],
  );
}

export function priceFor(plan: Plan, cycle: BillingCycle): PlanPrice | undefined {
  return plan.prices.find((price) => price.billing_cycle === cycle);
}

/** Base price plus extra seats beyond the plan's included users, per billing cycle (pre-tax). */
export function estimateTotal(plan: Plan, price: PlanPrice, seats: number) {
  const extraSeats = Math.max(0, seats - plan.included_seats);
  const total =
    Number(price.base_price.amount) + extraSeats * Number(price.extra_seat_price.amount);
  return { total: Math.round(total * 100) / 100, extraSeats, currency: price.base_price.currency };
}

/** Best annual discount across plans vs. 12 monthly payments, as a whole percentage. */
export function maxAnnualSavings(plans: Plan[]) {
  let best = 0;
  for (const plan of plans) {
    const monthly = priceFor(plan, "monthly");
    const annual = priceFor(plan, "annual");
    if (!monthly || !annual) continue;
    const yearOfMonthly = Number(monthly.base_price.amount) * 12;
    if (yearOfMonthly > 0) best = Math.max(best, 1 - Number(annual.base_price.amount) / yearOfMonthly);
  }
  return Math.floor(best * 100);
}

/** Plans ordered from cheapest to most expensive (by monthly base price, else any price). */
export function sortPlans(plans: Plan[]) {
  const base = (plan: Plan) =>
    Number((priceFor(plan, "monthly") ?? plan.prices[0])?.base_price.amount ?? 0);
  return [...plans].sort((a, b) => base(a) - base(b));
}
