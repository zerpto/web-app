"use client";

import { CubeIcon } from "@heroicons/react/24/outline";
import { keepPreviousData } from "@tanstack/react-query";
import clsx from "clsx";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { ItemField } from "@/components/finance/item-field";
import { ItemName, WarehouseName } from "@/components/inventory/lookups";
import { MOVEMENT_SOURCE_HREF } from "@/components/inventory/movements-page";
import { Badge } from "@/components/ui/badge";
import { Card, EmptyState, QueryError, TableSkeleton } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { $api } from "@/lib/api/query";
import { downloadCsv } from "@/lib/csv";
import { useBaseCurrency } from "@/lib/finance";
import { rangePreset, today, useFormatDay, useFormatMoney } from "@/lib/format";
import { useWarehouses } from "@/lib/inventory";
import { AsOfControls, RangeControls, ReportShell } from "./report-shell";

const cell = "px-4 py-3 whitespace-nowrap sm:px-6";

/** GET /v1/reports/stock-card: every movement of one item, with a running balance. */
export function StockCardReport({ initialItem = "", initialWarehouse = "" }: { initialItem?: string; initialWarehouse?: string }) {
  const t = useTranslations("reports");
  const ts = useTranslations("stockCard");
  const tm = useTranslations("movements");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const baseCurrency = useBaseCurrency();
  const { options } = useWarehouses();
  const [item, setItem] = useState(initialItem);
  const [warehouse, setWarehouse] = useState(initialWarehouse);
  const [range, setRange] = useState(() => rangePreset("thisMonth"));
  const query = $api.useQuery(
    "get",
    "/v1/reports/stock-card",
    { params: { query: { item_id: item, start_date: range.start, end_date: range.end, ...(warehouse && { warehouse_id: warehouse }) } } },
    { enabled: Boolean(item), placeholderData: keepPreviousData },
  );
  const data = query.data;

  return (
    <ReportShell
      title={t("names.stockCard")}
      description={t("about.stockCard")}
      controls={
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <ItemField compact={false} stockedOnly label={ts("item")} value={item} onChange={setItem} />
            <SelectField label={ts("warehouse")} value={warehouse} onChange={setWarehouse} options={[{ value: "", label: ts("allWarehouses") }, ...options]} />
          </div>
          <RangeControls start={range.start} end={range.end} onChange={setRange} />
        </div>
      }
      isFetching={query.isFetching && !query.isPending}
      onExport={
        data &&
        (() =>
          downloadCsv(`stock-card-${data.start_date}-${data.end_date}`, [
            [ts("date"), ts("type"), ts("quantity"), ts("unitCost"), ts("running")],
            [ts("opening"), "", "", "", data.opening_quantity],
            ...data.lines.map((l) => [l.date, tm(`types.${l.type}`), l.quantity, l.unit_cost ?? "", l.running_quantity ?? ""]),
            [ts("closing"), "", "", "", data.closing_quantity],
          ]))
      }
    >
      {!item ? (
        <Card>
          <EmptyState icon={CubeIcon} title={ts("pickItem")} description={ts("pickItemBody")} />
        </Card>
      ) : query.isPending ? (
        <Card>
          <TableSkeleton rows={5} />
        </Card>
      ) : query.isError ? (
        <Card>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </Card>
      ) : data ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-5">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{ts("opening")}</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">{format.number(Number(data.opening_quantity))}</p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{ts("movement")}</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">
                {format.number(Number(data.closing_quantity) - Number(data.opening_quantity))}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{ts("closing")}</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">{format.number(Number(data.closing_quantity))}</p>
            </Card>
          </div>
          <Card className="overflow-hidden">
            <p className="border-b border-zinc-200 px-6 py-3 text-sm font-medium text-zinc-900 dark:border-white/10 dark:text-white">
              <ItemName id={data.item_id} showSku />
            </p>
            {data.lines.length === 0 ? (
              <EmptyState icon={CubeIcon} title={ts("noMovements")} />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-zinc-50 text-left text-xs text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
                    <tr>
                      <th scope="col" className={clsx(cell, "font-medium")}>{ts("date")}</th>
                      <th scope="col" className={clsx(cell, "font-medium")}>{ts("type")}</th>
                      <th scope="col" className={clsx(cell, "hidden font-medium md:table-cell")}>{ts("warehouse")}</th>
                      <th scope="col" className={clsx(cell, "text-right font-medium")}>{ts("quantity")}</th>
                      <th scope="col" className={clsx(cell, "hidden text-right font-medium md:table-cell")}>{ts("unitCost")}</th>
                      <th scope="col" className={clsx(cell, "text-right font-medium")}>{ts("running")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
                    <tr className="bg-zinc-50/60 text-zinc-600 dark:bg-white/[0.02] dark:text-zinc-400">
                      <td className={cell} colSpan={5}>{ts("opening")}</td>
                      <td className={clsx(cell, "text-right tabular-nums")}>{format.number(Number(data.opening_quantity))}</td>
                    </tr>
                    {data.lines.map((line) => {
                      const qty = Number(line.quantity);
                      return (
                        <tr key={line.id}>
                          <td className={cell}>{formatDay(line.date)}</td>
                          <td className={cell}>
                            <span className="flex items-center gap-2">
                              <Badge>{tm(`types.${line.type}`)}</Badge>
                              {line.source_type && (
                                <Link href={MOVEMENT_SOURCE_HREF[line.source_type]} className="text-xs font-medium text-brand-700 hover:underline dark:text-brand-400">
                                  {tm(`sources.${line.source_type}`)}
                                </Link>
                              )}
                            </span>
                          </td>
                          <td className={clsx(cell, "hidden md:table-cell")}><WarehouseName id={line.warehouse_id} /></td>
                          <td className={clsx(cell, "text-right font-medium tabular-nums", qty < 0 ? "text-danger-700 dark:text-danger-400" : "text-accent-700 dark:text-accent-400")}>
                            {qty > 0 ? "+" : ""}{format.number(qty)}
                          </td>
                          <td className={clsx(cell, "hidden text-right tabular-nums text-zinc-700 md:table-cell dark:text-zinc-300")}>
                            {line.unit_cost ? formatMoney(line.unit_cost, baseCurrency) : "—"}
                          </td>
                          <td className={clsx(cell, "text-right tabular-nums text-zinc-900 dark:text-white")}>
                            {line.running_quantity ? format.number(Number(line.running_quantity)) : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot className="border-t border-zinc-200 bg-zinc-50/60 font-semibold dark:border-white/10 dark:bg-white/[0.02]">
                    <tr>
                      <td className={cell} colSpan={5}>{ts("closing")}</td>
                      <td className={clsx(cell, "text-right tabular-nums")}>{format.number(Number(data.closing_quantity))}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </Card>
        </div>
      ) : null}
    </ReportShell>
  );
}

/** GET /v1/reports/inventory-valuation: moving-average value of stock; ties to the GL inventory account. */
export function InventoryValuationReport({ initialWarehouse = "" }: { initialWarehouse?: string }) {
  const t = useTranslations("reports");
  const tv = useTranslations("valuation");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const { options } = useWarehouses();
  const [asOf, setAsOf] = useState(today());
  const [warehouse, setWarehouse] = useState(initialWarehouse);
  const query = $api.useQuery(
    "get",
    "/v1/reports/inventory-valuation",
    { params: { query: { as_of: asOf, ...(warehouse && { warehouse_id: warehouse }) } } },
    { placeholderData: keepPreviousData },
  );
  const data = query.data;

  return (
    <ReportShell
      title={t("names.inventoryValuation")}
      description={t("about.inventoryValuation")}
      controls={
        <div className="space-y-4">
          <AsOfControls value={asOf} onChange={setAsOf} />
          <div className="max-w-xs">
            <SelectField label={tv("warehouse")} value={warehouse} onChange={setWarehouse} options={[{ value: "", label: tv("allWarehouses") }, ...options]} />
          </div>
        </div>
      }
      isFetching={query.isFetching && !query.isPending}
      onExport={
        data &&
        (() =>
          downloadCsv(`inventory-valuation-${data.as_of}`, [
            [tv("item"), tv("warehouse"), tv("quantity"), tv("averageCost"), tv("value")],
            ...data.lines.map((l) => [l.item_id, l.warehouse_id, l.quantity, l.average_cost, l.value]),
            [tv("total"), "", "", "", data.total],
          ]))
      }
    >
      {query.isPending ? (
        <Card>
          <TableSkeleton rows={5} />
        </Card>
      ) : query.isError ? (
        <Card>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </Card>
      ) : data ? (
        <div className="space-y-6">
          <Card className="p-5">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{tv("total")}</p>
            <p className="mt-1 text-3xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">{formatMoney(data.total, data.currency)}</p>
            <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">{tv("tiesToGl")}</p>
          </Card>
          <Card className="overflow-hidden">
            {data.lines.length === 0 ? (
              <EmptyState icon={CubeIcon} title={tv("empty")} />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-zinc-50 text-left text-xs text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
                    <tr>
                      <th scope="col" className={clsx(cell, "font-medium")}>{tv("item")}</th>
                      <th scope="col" className={clsx(cell, "hidden font-medium sm:table-cell")}>{tv("warehouse")}</th>
                      <th scope="col" className={clsx(cell, "text-right font-medium")}>{tv("quantity")}</th>
                      <th scope="col" className={clsx(cell, "hidden text-right font-medium md:table-cell")}>{tv("averageCost")}</th>
                      <th scope="col" className={clsx(cell, "text-right font-medium")}>{tv("value")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
                    {data.lines.map((line) => (
                      <tr key={`${line.item_id}:${line.warehouse_id}`}>
                        <td className={cell}><span className="font-medium text-zinc-900 dark:text-white"><ItemName id={line.item_id} showSku /></span></td>
                        <td className={clsx(cell, "hidden sm:table-cell")}><WarehouseName id={line.warehouse_id} /></td>
                        <td className={clsx(cell, "text-right tabular-nums")}>{format.number(Number(line.quantity))}</td>
                        <td className={clsx(cell, "hidden text-right tabular-nums md:table-cell")}>{formatMoney(line.average_cost, data.currency)}</td>
                        <td className={clsx(cell, "text-right font-medium tabular-nums text-zinc-900 dark:text-white")}>{formatMoney(line.value, data.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-zinc-200 bg-zinc-50/60 font-semibold dark:border-white/10 dark:bg-white/[0.02]">
                    <tr>
                      <td className={cell} colSpan={4}>{tv("total")}</td>
                      <td className={clsx(cell, "text-right tabular-nums")}>{formatMoney(data.total, data.currency)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </Card>
        </div>
      ) : null}
    </ReportShell>
  );
}
