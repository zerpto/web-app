import type { Plan, PlanPrice } from "@zerpto/sdk";
import type { BillingCycle } from "@/lib/api/billing-api";

export function priceFor(plan: Plan, cycle: BillingCycle): PlanPrice | undefined {
  return plan.prices.find((price) => price.billingCycle === cycle);
}

/** Base price plus extra seats beyond the plan's included users, per billing cycle (pre-tax). */
export function estimateTotal(plan: Plan, price: PlanPrice, seats: number) {
  const extraSeats = Math.max(0, seats - plan.includedSeats);
  const total = Number(price.basePrice.amount) + extraSeats * Number(price.extraSeatPrice.amount);
  return { total: Math.round(total * 100) / 100, extraSeats, currency: price.basePrice.currency };
}

/** Best annual discount across plans vs. 12 monthly payments, as a whole percentage. */
export function maxAnnualSavings(plans: Plan[]) {
  let best = 0;
  for (const plan of plans) {
    const monthly = priceFor(plan, "monthly");
    const annual = priceFor(plan, "annual");
    if (!monthly || !annual) continue;
    const yearOfMonthly = Number(monthly.basePrice.amount) * 12;
    if (yearOfMonthly > 0)
      best = Math.max(best, 1 - Number(annual.basePrice.amount) / yearOfMonthly);
  }
  return Math.floor(best * 100);
}

/** Plans ordered from cheapest to most expensive (by monthly base price, else any price). */
export function sortPlans(plans: Plan[]) {
  const base = (plan: Plan) =>
    Number((priceFor(plan, "monthly") ?? plan.prices[0])?.basePrice.amount ?? 0);
  return [...plans].sort((a, b) => base(a) - base(b));
}
