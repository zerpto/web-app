import { $api } from "@/lib/api/query";
import type { components } from "@/lib/api/schema";
import { useAllRows } from "@/lib/api/use-cursor-list";

export type ApiPlan = components["schemas"]["ApiPlan"];
export type UsageSummary = components["schemas"]["UsageSummary"];
export type GroupBy = NonNullable<UsageSummary["group_by"]>;

/** Usage of the current period, broken down by API key or OAuth app. */
export function useUsageSummary(groupBy: GroupBy) {
  return $api.useQuery("get", "/v1/billing/usage", { params: { query: { group_by: groupBy } } }, { refetchInterval: 60_000 });
}

export function useApiPlans() {
  const list = useAllRows("/v1/billing/api-plans");
  const current = list.rows.find((plan) => plan.is_current);
  return { ...list, plans: list.rows, current };
}

export function useUsageAlerts() {
  return $api.useQuery("get", "/v1/billing/usage-alerts", {});
}

/** Used share of the quota as a number (can exceed 100). */
export function usagePercent(used: number, quota: number) {
  if (quota <= 0) return used > 0 ? 100 : 0;
  return (used / quota) * 100;
}

/** Bar colour by how much of the quota is used: calm, warning, over. */
export function percentTone(percent: number) {
  if (percent >= 100) return { bar: "bg-danger-600" };
  if (percent >= 80) return { bar: "bg-danger-400" };
  return { bar: "bg-accent-500" };
}
