import type { Asset } from "@zerpto/sdk";
export type { Asset, AssetCategory } from "@zerpto/sdk";
import Decimal from "decimal.js";
import { useMemo } from "react";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useAllRows } from "@/lib/api/use-cursor-list";

export type AssetStatus = Asset["status"];
export const ASSET_STATUSES: AssetStatus[] = ["active", "fully_depreciated", "disposed"];

/** Every asset category (a short list, loaded in full). */
export function useAssetCategories() {
  const list = useAllRows("/v1/assets/categories");
  const byId = useMemo(
    () => new Map(list.rows.map((category) => [category.id, category])),
    [list.rows],
  );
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
  return useApiQuery(
    "/v1/assets/{id}",
    { id: id ?? "" },
    (request) => sdk.assets.getAsset(request),
    { enabled: Boolean(id) },
  );
}

/** Share of the depreciable amount (cost minus salvage) already written off, 0 to 100. */
export function depreciationPercent(
  asset: Pick<Asset, "acquisitionCost" | "salvageValue" | "accumulatedDepreciation">,
) {
  const depreciable = new Decimal(asset.acquisitionCost).minus(asset.salvageValue ?? 0);
  if (depreciable.lte(0)) return 100;
  return Decimal.min(
    100,
    new Decimal(asset.accumulatedDepreciation).div(depreciable).times(100),
  ).toNumber();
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
