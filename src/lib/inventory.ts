import { useMemo } from "react";
import type { components } from "@/lib/api/schema";
import { useAllRows } from "@/lib/api/use-cursor-list";

export type Warehouse = components["schemas"]["Warehouse"];

/** All warehouses (a short list), cached for selects and name lookups. */
export function useWarehouses() {
  const list = useAllRows("/v1/inventory/warehouses");
  const byId = useMemo(() => new Map(list.rows.map((warehouse) => [warehouse.id, warehouse])), [list.rows]);
  const options = useMemo(
    () =>
      list.rows
        .filter((warehouse) => warehouse.status === "active")
        .map((warehouse) => ({ value: warehouse.id, label: `${warehouse.code} · ${warehouse.name}` })),
    [list.rows],
  );
  return { ...list, warehouses: list.rows, byId, options };
}
