"use client";

import type { StockLevel } from "@zerpto/sdk";
import { ArrowTrendingUpIcon, CubeIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { ItemField } from "@/components/finance/item-field";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Card, EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useBaseCurrency } from "@/lib/finance";
import { today, useFormatMoney, toDate } from "@/lib/format";
import { useWarehouses } from "@/lib/inventory";

/** /v1/inventory/stock: quantity per item and warehouse, with the valuation total on top. */
export function StockPage({
  initialItem = "",
  initialWarehouse = "",
}: {
  initialItem?: string;
  initialWarehouse?: string;
}) {
  const t = useTranslations("stock");
  const formatMoney = useFormatMoney();
  const baseCurrency = useBaseCurrency();
  const [item, setItem] = useState(initialItem);
  const [warehouse, setWarehouse] = useState(initialWarehouse);
  const { options } = useWarehouses();
  const list = useCursorList("/v1/inventory/stock", {
    limit: 50,
    filters: { ...(item && { itemId: item }), ...(warehouse && { warehouseId: warehouse }) },
  });
  const valuation = useApiQuery(
    "/v1/reports/inventory-valuation",
    { asOf: toDate(today()), ...(warehouse && { warehouseId: warehouse }) },
    (request) => sdk.reports.getInventoryValuation(request),
  );

  const columns: Column<StockLevel>[] = [
    {
      id: "item",
      header: t("item"),
      cell: (row) => (
        <div className="min-w-0 font-medium text-zinc-900 dark:text-white">
          {row.item.name}
          {row.item.sku && (
            <span className="ml-2 text-xs font-normal text-zinc-500 dark:text-zinc-400">
              {row.item.sku}
            </span>
          )}
        </div>
      ),
    },
    { id: "warehouse", header: t("warehouse"), hideBelow: "sm", cell: (row) => row.warehouse.name },
    {
      id: "quantity",
      header: t("quantity"),
      align: "right",
      cell: (row) => (
        <span className="font-medium text-zinc-900 dark:text-white">{Number(row.quantity)}</span>
      ),
    },
    {
      id: "cost",
      header: t("averageCost"),
      align: "right",
      hideBelow: "md",
      cell: (row) => (row.averageCost ? formatMoney(row.averageCost, baseCurrency) : "—"),
    },
    {
      id: "value",
      header: t("value"),
      align: "right",
      hideBelow: "md",
      cell: (row) => (row.value ? formatMoney(row.value, baseCurrency) : "—"),
    },
    {
      id: "card",
      header: t("stockCard"),
      srOnly: true,
      align: "right",
      cell: (row) => (
        <Link
          href={`/reports/stock-card?item=${encodeURIComponent(row.item.id)}&warehouse=${encodeURIComponent(row.warehouse.id)}`}
          className="text-brand-700 dark:text-brand-400 inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
        >
          <ArrowTrendingUpIcon aria-hidden="true" className="size-4" />
          {t("stockCard")}
        </Link>
      ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("totalValue")}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">
            {valuation.data ? (
              formatMoney(valuation.data.total, valuation.data.currency)
            ) : (
              <span className="inline-block h-7 w-32 animate-pulse rounded bg-zinc-200 dark:bg-white/10" />
            )}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("stockLines")}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">
            {valuation.data ? (
              valuation.data.lines.length
            ) : (
              <span className="inline-block h-7 w-12 animate-pulse rounded bg-zinc-200 dark:bg-white/10" />
            )}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("valuationNote")}</p>
          <Link
            href="/reports/inventory-valuation"
            className="text-brand-700 dark:text-brand-400 mt-2 inline-block text-sm font-medium hover:underline"
          >
            {t("openValuation")}
          </Link>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:max-w-2xl">
        <ItemField compact={false} stockedOnly label={t("item")} value={item} onChange={setItem} />
        <SelectField
          label={t("warehouse")}
          value={warehouse}
          onChange={setWarehouse}
          options={[{ value: "", label: t("allWarehouses") }, ...options]}
        />
      </div>

      <DataTable
        list={list}
        columns={columns}
        rowKey={(row) => `${row.item.id}:${row.warehouse.id}`}
        filtered={Boolean(item || warehouse)}
        empty={<EmptyState icon={CubeIcon} title={t("empty")} description={t("emptyBody")} />}
      />
    </PageContainer>
  );
}
