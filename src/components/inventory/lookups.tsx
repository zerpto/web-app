"use client";

import { useTranslations } from "next-intl";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useWarehouses } from "@/lib/inventory";

const placeholder = (
  <span className="inline-block h-3.5 w-24 animate-pulse rounded bg-zinc-200 align-middle dark:bg-white/10" />
);

/** One item by id (cached). */
export function useItem(id: string | undefined) {
  return useApiQuery("/v1/items/{id}", { id: id ?? "" }, (request) => sdk.items.getItem(request), {
    enabled: Boolean(id),
    staleTime: 5 * 60_000,
  });
}

/** Resolves an item id to its name (and optionally the SKU underneath). */
export function ItemName({ id, showSku = false }: { id: string; showSku?: boolean }) {
  const t = useTranslations("common");
  const query = useItem(id);
  if (query.data) {
    return showSku ? (
      <span className="block min-w-0">
        <span className="block truncate">{query.data.name}</span>
        <span className="block text-xs text-zinc-500 dark:text-zinc-400">{query.data.sku}</span>
      </span>
    ) : (
      <>{query.data.name}</>
    );
  }
  if (query.isError) return <span className="text-zinc-400">{t("unknown")}</span>;
  return placeholder;
}

/** Resolves an item id to its SKU. */
export function ItemSku({ id }: { id: string }) {
  const query = useItem(id);
  if (query.data) return <>{query.data.sku}</>;
  if (query.isError) return <>—</>;
  return placeholder;
}

/** Resolves a warehouse id to its name. */
export function WarehouseName({ id }: { id: string }) {
  const t = useTranslations("common");
  const { byId, isPending } = useWarehouses();
  const warehouse = byId.get(id);
  if (warehouse) return <>{warehouse.name}</>;
  if (isPending) return placeholder;
  return <span className="text-zinc-400">{t("unknown")}</span>;
}

/** On-hand quantity of one item in one warehouse (0 when there is no stock row). */
export function useStockQuantity(itemId: string | undefined, warehouseId: string | undefined) {
  const query = useApiQuery(
    "/v1/inventory/stock",
    { itemId: itemId ?? "", warehouseId: warehouseId ?? "", perPage: 1 },
    (request) => sdk.inventory.listStock(request),
    { enabled: Boolean(itemId && warehouseId), staleTime: 15_000 },
  );
  const row = query.data?.data[0];
  return { ...query, quantity: query.data ? Number(row?.quantity ?? 0) : undefined };
}
