"use client";

import type { StockMovement } from "@zerpto/sdk";
import { ArrowsRightLeftIcon } from "@heroicons/react/24/outline";
import clsx from "clsx";
import { useFormatter, useTranslations } from "next-intl";
import { ItemField } from "@/components/finance/item-field";
import { TextLink } from "@/components/ui/text-link";
import { Badge } from "@/components/ui/badge";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Section } from "@/components/ui/detail";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useCrumbs } from "@/lib/breadcrumbs";
import { useBaseCurrency } from "@/lib/finance";
import { useFormatDay, useFormatMoney, toDate } from "@/lib/format";
import { useWarehouses } from "@/lib/inventory";
import { useUrlParam } from "@/lib/use-url-state";
import { ItemName, ItemSku, WarehouseName } from "./lookups";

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
  const c = useCrumbs();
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
        <div className="min-w-0">
          <p className="max-w-xs truncate font-medium text-zinc-900 dark:text-white">
            <ItemName id={row.itemId} />
          </p>
          <p className="text-xs text-zinc-500 lg:hidden dark:text-zinc-400">
            <ItemSku id={row.itemId} />
          </p>
        </div>
      ),
    },
    {
      id: "sku",
      header: t("sku"),
      hideBelow: "lg",
      cell: (row) => (
        <span className="text-zinc-600 dark:text-zinc-300">
          <ItemSku id={row.itemId} />
        </span>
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
          <TextLink href={MOVEMENT_SOURCE_HREF[row.sourceType]} className="text-sm font-medium">
            {t(`sources.${row.sourceType}`)}
          </TextLink>
        ) : (
          "—"
        ),
    },
  ];

  const filtered = type !== "all" || Boolean(item || warehouse || from || to);

  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        description={t("description")}
        crumbs={c.nav("/inventory/movements")}
      />
      <Section.Wrapper>
        <Section>
          <DataTable
            list={list}
            columns={columns}
            rowKey={(row) => row.id}
            filtered={filtered}
            filters={
              <>
                <SegmentedControl
                  label={t("type")}
                  size="sm"
                  value={type}
                  onChange={setType}
                  options={[
                    { value: "all", label: tc("all") },
                    ...TYPES.map((value) => ({ value, label: t(`types.${value}`) })),
                  ]}
                />
                <div className="w-full sm:w-56">
                  <ItemField label={t("item")} value={item} onChange={setItem} />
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
                <div className="w-full sm:w-40">
                  <TextField
                    compact
                    label={tc("from")}
                    type="date"
                    value={from}
                    max={to || undefined}
                    onChange={(e) => setFrom(e.target.value)}
                  />
                </div>
                <div className="w-full sm:w-40">
                  <TextField
                    compact
                    label={tc("to")}
                    type="date"
                    value={to}
                    min={from || undefined}
                    onChange={(e) => setTo(e.target.value)}
                  />
                </div>
              </>
            }
            empty={
              <EmptyState
                icon={ArrowsRightLeftIcon}
                title={t("empty")}
                description={t("emptyBody")}
              />
            }
          />
        </Section>
      </Section.Wrapper>
    </PageContainer>
  );
}
