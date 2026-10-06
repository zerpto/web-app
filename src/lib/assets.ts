import Decimal from "decimal.js";
import { useMemo } from "react";
import { $api } from "@/lib/api/query";
import type { components } from "@/lib/api/schema";
import { useAllRows } from "@/lib/api/use-cursor-list";

export type Asset = components["schemas"]["Asset"];
export type AssetCategory = components["schemas"]["AssetCategory"];
export type AssetStatus = Asset["status"];
export const ASSET_STATUSES: AssetStatus[] = ["active", "fully_depreciated", "disposed"];

/** Every asset category (a short list, loaded in full). */
export function useAssetCategories() {
  const list = useAllRows("/v1/assets/categories");
  const byId = useMemo(() => new Map(list.rows.map((category) => [category.id, category])), [list.rows]);
  const options = useMemo(
    () =>
      list.rows
        .filter((category) => category.status === "active")
        .map((category) => ({ value: category.id, label: category.name })),
    [list.rows],
  );
  return { ...list, categories: list.rows, byId, options };
}

export function useAsset(id: string | undefined) {
  return $api.useQuery("get", "/v1/assets/{id}", { params: { path: { id: id ?? "" } } }, { enabled: Boolean(id) });
}

/** Share of the depreciable amount (cost minus salvage) already written off, 0 to 100. */
export function depreciationPercent(asset: Pick<Asset, "acquisition_cost" | "salvage_value" | "accumulated_depreciation">) {
  const depreciable = new Decimal(asset.acquisition_cost).minus(asset.salvage_value ?? 0);
  if (depreciable.lte(0)) return 100;
  return Decimal.min(100, new Decimal(asset.accumulated_depreciation).div(depreciable).times(100)).toNumber();
}

/** Rough monthly charge for the form preview; the API computes the real schedule. */
export function estimateMonthly({
  cost,
  salvage,
  life,
  method,
  rate,
}: {
  cost: Decimal;
  salvage: Decimal;
  life: number;
  method: "straight_line" | "declining_balance";
  rate: Decimal;
}) {
  if (cost.lte(0)) return null;
  if (method === "declining_balance") return cost.times(rate).div(12).toDecimalPlaces(2);
  if (life <= 0) return null;
  return Decimal.max(0, cost.minus(salvage)).div(life).toDecimalPlaces(2);
}
