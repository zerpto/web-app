"use client";

import type { StockMovement } from "@zerpto/sdk";
import { ArrowsRightLeftIcon } from "@heroicons/react/24/outline";
import clsx from "clsx";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { ItemField } from "@/components/finance/item-field";
import { Badge } from "@/components/ui/badge";
import { type Column, DataTable } from "@/components/ui/data-table";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useBaseCurrency } from "@/lib/finance";
import { useFormatDay, useFormatMoney, toDate } from "@/lib/format";
import { useWarehouses } from "@/lib/inventory";
import { useUrlParam } from "@/lib/use-url-state";
import { ItemName, WarehouseName } from "./lookups";

type Movement = StockMovement;
const TYPES: Movement["type"][] = [
  "receipt",
  "delivery",
  "adjustment",
  "transfer_in",
  "transfer_out",
];

/** Where a movement's source document is listed. */
export const MOVEMENT_SOURCE_HREF = {
  goods_receipt: "/purchases/receipts",
  delivery: "/sales/deliveries",
  stock_adjustment: "/inventory/adjustments",
  stock_transfer: "/inventory/transfers",
  expense: "/purchases/expenses",
  income: "/sales/income",
} as const;

/** /v1/inventory/movements: the append-only stock ledger. */
export function MovementsPage() {
  const t = useTranslations("movements");
  const tc = useTranslations("common");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const format = useFormatter();
  const baseCurrency = useBaseCurrency();
  const [type, setType] = useUrlParam<Movement["type"] | "all">("type", "all", ["all", ...TYPES]);
  const [item, setItem] = useUrlParam("item", "");
  const [warehouse, setWarehouse] = useUrlParam("warehouse", "");
  const [from, setFrom] = useUrlParam("date_from", "");
  const [to, setTo] = useUrlParam("date_to", "");
  const { options } = useWarehouses();
  const list = useCursorList("/v1/inventory/movements", {
    limit: 50,
    filters: {
      ...(type !== "all" && { type }),
      ...(item && { itemId: item }),
      ...(warehouse && { warehouseId: warehouse }),
      ...(from && { dateFrom: toDate(from) }),
      ...(to && { dateTo: toDate(to) }),
    },
  });

  const columns: Column<Movement>[] = [
    {
      id: "item",
      header: t("item"),
      cell: (row) => (
        <div className="min-w-0 font-medium text-zinc-900 dark:text-white">
          <ItemName id={row.itemId} showSku />
        </div>
      ),
    },
    { id: "date", header: t("date"), hideBelow: "sm", cell: (row) => formatDay(row.date) },
    {
      id: "warehouse",
      header: t("warehouse"),
      hideBelow: "lg",
      cell: (row) => <WarehouseName id={row.warehouseId} />,
    },
    {
      id: "type",
      header: t("type"),
      hideBelow: "md",
      cell: (row) => <Badge>{t(`types.${row.type}`)}</Badge>,
    },
    {
      id: "quantity",
      header: t("quantity"),
      align: "right",
      cell: (row) => {
        const qty = Number(row.quantity);
        return (
          <span
            className={clsx(
              "font-medium",
              qty < 0
                ? "text-danger-700 dark:text-danger-400"
                : "text-accent-700 dark:text-accent-400",
            )}
          >
            {qty > 0 ? "+" : ""}
            {format.number(qty)}
          </span>
        );
      },
    },
    {
      id: "running",
      header: t("running"),
      align: "right",
      hideBelow: "md",
      cell: (row) => (row.runningQuantity ? format.number(Number(row.runningQuantity)) : "—"),
    },
    {
      id: "cost",
      header: t("unitCost"),
      align: "right",
      hideBelow: "xl",
      cell: (row) => (row.unitCost ? formatMoney(row.unitCost, baseCurrency) : "—"),
    },
    {
      id: "source",
      header: t("source"),
      hideBelow: "lg",
      cell: (row) =>
        row.sourceType ? (
          <Link
            href={MOVEMENT_SOURCE_HREF[row.sourceType]}
            className="text-brand-700 dark:text-brand-400 text-sm font-medium hover:underline"
          >
            {t(`sources.${row.sourceType}`)}
          </Link>
        ) : (
          "—"
        ),
    },
  ];

  const filtered = type !== "all" || Boolean(item || warehouse || from || to);

  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} />
      <SegmentedControl
        label={t("type")}
        value={type}
        onChange={setType}
        options={[
          { value: "all", label: tc("all") },
          ...TYPES.map((value) => ({ value, label: t(`types.${value}`) })),
        ]}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ItemField compact={false} label={t("item")} value={item} onChange={setItem} />
        <SelectField
          label={t("warehouse")}
          value={warehouse}
          onChange={setWarehouse}
          options={[{ value: "", label: t("allWarehouses") }, ...options]}
        />
        <TextField
          label={tc("from")}
          type="date"
          value={from}
          max={to || undefined}
          onChange={(e) => setFrom(e.target.value)}
        />
        <TextField
          label={tc("to")}
          type="date"
          value={to}
          min={from || undefined}
          onChange={(e) => setTo(e.target.value)}
        />
      </div>
      <DataTable
        list={list}
        columns={columns}
        rowKey={(row) => row.id}
        filtered={filtered}
        empty={
          <EmptyState icon={ArrowsRightLeftIcon} title={t("empty")} description={t("emptyBody")} />
        }
      />
    </PageContainer>
  );
}
