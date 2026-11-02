"use client";

import type { StockLevel } from "@zerpto/sdk";
import { ArrowTrendingUpIcon, CubeIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { ItemField } from "@/components/finance/item-field";
import { TextLink } from "@/components/ui/text-link";
import { type Column, DataTable } from "@/components/ui/data-table";
import { DetailStats, Section } from "@/components/ui/detail";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useCrumbs } from "@/lib/breadcrumbs";
import { useBaseCurrency } from "@/lib/finance";
import { today, useFormatMoney, toDate } from "@/lib/format";
import { useWarehouses } from "@/lib/inventory";
import { useUrlParam } from "@/lib/use-url-state";

/** /v1/inventory/stock: quantity per item and warehouse, with the valuation total on top. */
export function StockPage() {
  const t = useTranslations("stock");
  const c = useCrumbs();
  const formatMoney = useFormatMoney();
  const baseCurrency = useBaseCurrency();
  const [item, setItem] = useUrlParam("item", "");
  const [warehouse, setWarehouse] = useUrlParam("warehouse", "");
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
        <div className="min-w-0">
          <p className="max-w-xs truncate font-medium text-zinc-900 dark:text-white">
            {row.item.name}
          </p>
          <p className="text-xs text-zinc-500 lg:hidden dark:text-zinc-400">{row.item.sku}</p>
        </div>
      ),
    },
    {
      id: "sku",
      header: t("sku"),
      hideBelow: "lg",
      cell: (row) => (
        <span className="text-zinc-600 dark:text-zinc-300">{row.item.sku ?? "—"}</span>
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
        <TextLink
          href={`/reports/stock-card?item=${encodeURIComponent(row.item.id)}&warehouse=${encodeURIComponent(row.warehouse.id)}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium"
        >
          <ArrowTrendingUpIcon aria-hidden="true" className="size-4" />
          {t("stockCard")}
        </TextLink>
      ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        description={t("description")}
        crumbs={c.nav("/inventory/stock")}
      />

      <Section.Wrapper>
        <DetailStats
          items={[
            {
              label: t("totalValue"),
              value: valuation.data ? (
                formatMoney(valuation.data.total, valuation.data.currency)
              ) : (
                <span className="inline-block h-6 w-32 animate-pulse rounded bg-zinc-200 dark:bg-white/10" />
              ),
            },
            {
              label: t("stockLines"),
              value: valuation.data ? (
                valuation.data.lines.length
              ) : (
                <span className="inline-block h-6 w-12 animate-pulse rounded bg-zinc-200 dark:bg-white/10" />
              ),
            },
            {
              label: t("valuationNote"),
              value: (
                <TextLink href="/reports/inventory-valuation" className="text-sm font-medium">
                  {t("openValuation")}
                </TextLink>
              ),
            },
          ]}
        />

        <Section>
          <DataTable
            list={list}
            columns={columns}
            rowKey={(row) => `${row.item.id}:${row.warehouse.id}`}
            filtered={Boolean(item || warehouse)}
            filters={
              <>
                <div className="w-full sm:w-64">
                  <ItemField stockedOnly label={t("item")} value={item} onChange={setItem} />
                </div>
                <div className="w-full sm:w-48">
                  <SelectField
                    compact
                    label={t("warehouse")}
                    value={warehouse}
                    onChange={setWarehouse}
                    options={[{ value: "", label: t("allWarehouses") }, ...options]}
                  />
                </div>
              </>
            }
            empty={<EmptyState icon={CubeIcon} title={t("empty")} description={t("emptyBody")} />}
          />
        </Section>
      </Section.Wrapper>
    </PageContainer>
  );
}
