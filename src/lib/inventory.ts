export type { Warehouse } from "@zerpto/sdk";
import { useMemo } from "react";
import { useAllRows } from "@/lib/api/use-cursor-list";

/** All warehouses (a short list), cached for selects and name lookups. */
export function useWarehouses() {
  const list = useAllRows("/v1/inventory/warehouses");
  const byId = useMemo(
    () => new Map(list.rows.map((warehouse) => [warehouse.id, warehouse])),
    [list.rows],
  );
  const options = useMemo(
    () =>
      list.rows
        .filter((warehouse) => warehouse.status === "active")
        .map((warehouse) => ({
          value: warehouse.id,
          label: `${warehouse.code} · ${warehouse.name}`,
        })),
    [list.rows],
  );
  return { ...list, warehouses: list.rows, byId, options };
}
