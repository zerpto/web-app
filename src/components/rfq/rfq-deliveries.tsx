"use client";

import type { Rfq, RfqLine } from "@zerpto/sdk";
import clsx from "clsx";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Section, detailStyles } from "@/components/ui/detail";
import { TextLink } from "@/components/ui/text-link";
import { addressLines } from "@/lib/address";
import { dayKey, useFormatDay } from "@/lib/format";
import { useWarehouses } from "@/lib/inventory";

type Grouping = Rfq["groupBy"];

/** One requested delivery, with the request's defaults filled in where the delivery left them out. */
type Entry = {
  id: string;
  line: RfqLine;
  quantity: string;
  warehouseId: string | null;
  /** The warehouse (or date) came from the request header, not the delivery itself. */
  warehouseInherited: boolean;
  date: Date | null;
  dateInherited: boolean;
};

type Group = { key: string; entries: Entry[] };

function entriesOf(rfq: Rfq): Entry[] {
  return rfq.lines.flatMap((line) =>
    line.deliveries.map((delivery) => ({
      id: delivery.id,
      line,
      quantity: delivery.quantity,
      warehouseId: delivery.warehouseId ?? rfq.defaultWarehouseId,
      warehouseInherited: !delivery.warehouseId && !!rfq.defaultWarehouseId,
      date: delivery.requiredDate ?? rfq.defaultRequiredDate,
      dateInherited: !delivery.requiredDate && !!rfq.defaultRequiredDate,
    })),
  );
}

/** Sorts empty keys ("no date", "no warehouse") last. */
const LAST = "￿";
const byDate = (a: Entry, b: Entry) =>
  (a.date ? dayKey(a.date) : LAST).localeCompare(b.date ? dayKey(b.date) : LAST);

function groupEntries(entries: Entry[], by: Grouping, nameOf: (id: string) => string): Group[] {
  const groups = new Map<string, Entry[]>();
  for (const entry of entries) {
    const key =
      by === "item"
        ? entry.line.id
        : by === "delivery_date"
          ? entry.date
            ? dayKey(entry.date)
            : ""
          : (entry.warehouseId ?? "");
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  const list = [...groups].map(([key, rows]) => ({ key, entries: rows }));
  // Items keep the request's order; their deliveries, and a warehouse's, run by date.
  if (by !== "delivery_date") list.forEach((group) => group.entries.sort(byDate));
  if (by === "delivery_date") list.sort((a, b) => (a.key || LAST).localeCompare(b.key || LAST));
  if (by === "warehouse")
    list.sort((a, b) => (a.key ? nameOf(a.key) : LAST).localeCompare(b.key ? nameOf(b.key) : LAST));
  return list;
}

type Column = {
  id: string;
  header: string;
  className?: string;
  cell: (entry: Entry) => React.ReactNode;
};

/** A value taken from the request's defaults: muted, with the reason for screen readers and on hover. */
function Inherited({ inherited, children }: { inherited: boolean; children: React.ReactNode }) {
  const t = useTranslations("rfq");
  if (!inherited) return <>{children}</>;
  return (
    <span title={t("fromDefault")} className="text-zinc-500 italic dark:text-zinc-400">
      {children}
      <span className="sr-only"> ({t("fromDefault")})</span>
    </span>
  );
}

/**
 * What was asked for and where it goes, grouped by item, by required date or by warehouse. The
 * grouping is kept in `?group=` so a shared link opens on the same view.
 */
export function RfqDeliveriesSection({ rfq }: { rfq: Rfq }) {
  const t = useTranslations("rfq");
  const format = useFormatter();
  const now = useNow();
  const formatDay = useFormatDay();
  const warehouses = useWarehouses();
  const by = rfq.groupBy;

  const entries = useMemo(() => entriesOf(rfq), [rfq]);
  const groups = useMemo(
    () => groupEntries(entries, by, (id) => warehouses.byId.get(id)?.name ?? id),
    [entries, by, warehouses.byId],
  );
  const warehouseCount = new Set(entries.map((entry) => entry.warehouseId).filter(Boolean)).size;
  const hasInherited = entries.some((entry) => entry.warehouseInherited || entry.dateInherited);

  const warehouseName = (id: string | null) => {
    if (!id) return "—";
    const warehouse = warehouses.byId.get(id);
    return warehouse ? `${warehouse.code} · ${warehouse.name}` : "…";
  };
  const quantity = (value: string, line: RfqLine) => `${value}${line.unit ? ` ${line.unit}` : ""}`;

  const item: Column = {
    id: "item",
    header: t("item"),
    cell: (entry) => (
      <span className="block max-w-xs truncate font-medium text-zinc-900 dark:text-white">
        {entry.line.description}
      </span>
    ),
  };
  const specification: Column = {
    id: "specification",
    header: t("specification"),
    className: "hidden md:table-cell",
    cell: (entry) => (
      <span
        title={entry.line.specification ?? undefined}
        className="block max-w-sm truncate text-zinc-600 dark:text-zinc-400"
      >
        {entry.line.specification ?? "—"}
      </span>
    ),
  };
  const date: Column = {
    id: "date",
    header: t("deliveryDate"),
    className: "whitespace-nowrap",
    cell: (entry) => (
      <Inherited inherited={entry.dateInherited}>
        {entry.date ? formatDay(entry.date) : "—"}
      </Inherited>
    ),
  };
  const warehouse: Column = {
    id: "warehouse",
    header: t("deliveryWarehouse"),
    cell: (entry) => (
      <Inherited inherited={entry.warehouseInherited}>
        <span className="block max-w-xs truncate">{warehouseName(entry.warehouseId)}</span>
      </Inherited>
    ),
  };
  const qty: Column = {
    id: "quantity",
    header: t("quantity"),
    className: "text-right tabular-nums whitespace-nowrap",
    cell: (entry) => quantity(entry.quantity, entry.line),
  };
  const columns: Column[] =
    by === "item"
      ? [date, warehouse, qty]
      : by === "delivery_date"
        ? [item, specification, warehouse, qty]
        : [item, specification, date, qty];

  function groupHeading(group: Group): { label: React.ReactNode; summary: React.ReactNode } {
    const first = group.entries[0];
    const itemCount = new Set(group.entries.map((entry) => entry.line.id)).size;
    if (by === "item") {
      return {
        label: (
          <span className="flex min-w-0 items-baseline gap-2">
            <span className="truncate font-semibold text-zinc-900 dark:text-white">
              {first.line.description}
            </span>
            {first.line.specification && (
              <span
                title={first.line.specification}
                className="hidden max-w-md truncate font-normal text-zinc-500 sm:inline dark:text-zinc-400"
              >
                {first.line.specification}
              </span>
            )}
            <span className="shrink-0 text-xs font-normal text-zinc-500 dark:text-zinc-400">
              {t("deliveryCount", { count: group.entries.length })}
            </span>
          </span>
        ),
        summary: quantity(first.line.totalQuantity, first.line),
      };
    }
    if (by === "delivery_date") {
      return {
        label: (
          <span className="flex min-w-0 items-baseline gap-2">
            <span className="font-semibold text-zinc-900 dark:text-white">
              {first.date ? formatDay(first.date, "long") : t("noDate")}
            </span>
            {first.date && (
              <span className="text-xs font-normal text-zinc-500 dark:text-zinc-400">
                {format.relativeTime(first.date, { now, unit: "day" })}
              </span>
            )}
          </span>
        ),
        summary: t("itemCount", { count: itemCount }),
      };
    }
    const place = first.warehouseId ? warehouses.byId.get(first.warehouseId) : undefined;
    const address = addressLines(place?.address).join(", ");
    return {
      label: (
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="truncate font-semibold text-zinc-900 dark:text-white">
            {first.warehouseId ? warehouseName(first.warehouseId) : t("noWarehouse")}
          </span>
          {address && (
            <span
              title={address}
              className="hidden max-w-md truncate font-normal text-zinc-500 sm:inline dark:text-zinc-400"
            >
              {address}
            </span>
          )}
        </span>
      ),
      summary: t("itemCount", { count: itemCount }),
    };
  }

  return (
    <Section
      title={t("itemsAndDeliveries")}
      subtitle={[
        t("itemCount", { count: rfq.lines.length }),
        t("deliveryCount", { count: entries.length }),
        t("warehouseCount", { count: warehouseCount }),
        hasInherited ? t("inheritedHint") : null,
      ]
        .filter(Boolean)
        .join(" · ")}
    >
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-y border-zinc-200 text-left text-zinc-500 dark:border-white/10 dark:text-zinc-400">
            <tr>
              {columns.map((column) => (
                <th
                  key={column.id}
                  scope="col"
                  className={clsx(detailStyles.th, "first:pl-(--row-start)", column.className)}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          {groups.map((group) => {
            const heading = groupHeading(group);
            return (
              <tbody
                key={group.key || "none"}
                className="border-b border-zinc-200 last:border-b-0 dark:border-white/10"
              >
                <tr className="bg-zinc-50 dark:bg-white/[0.03]">
                  <th
                    scope="rowgroup"
                    colSpan={columns.length - 1}
                    className={clsx(
                      detailStyles.td,
                      "text-left font-normal first:pl-(--row-start)",
                    )}
                  >
                    {heading.label}
                  </th>
                  <td
                    className={clsx(
                      detailStyles.td,
                      "text-right font-semibold whitespace-nowrap text-zinc-900 tabular-nums dark:text-white",
                    )}
                  >
                    {heading.summary}
                  </td>
                </tr>
                {group.entries.map((entry, row) => (
                  <tr key={entry.id}>
                    {columns.map((column, position) => (
                      <td
                        key={column.id}
                        className={clsx(
                          detailStyles.td,
                          "text-zinc-700 dark:text-zinc-300",
                          row > 0 && "dotted-top",
                          // Rows sit one step in from the group heading, numbered 1., 2., …
                          "first:pl-[calc(var(--row-start)+1rem)]",
                          column.className,
                        )}
                      >
                        {position === 0 ? (
                          <div className="flex min-w-0 items-baseline gap-2">
                            <span
                              aria-hidden="true"
                              className="w-5 shrink-0 text-right text-xs text-zinc-400 tabular-nums dark:text-zinc-500"
                            >
                              {row + 1}.
                            </span>
                            <span className="min-w-0">{column.cell(entry)}</span>
                          </div>
                        ) : (
                          column.cell(entry)
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            );
          })}
        </table>
      </div>
    </Section>
  );
}

/** The warehouses this request delivers to: code, name, address and how much goes to each. */
export function RfqWarehousesSection({ rfq }: { rfq: Rfq }) {
  const t = useTranslations("rfq");
  const warehouses = useWarehouses();
  const entries = useMemo(() => entriesOf(rfq), [rfq]);

  const used = useMemo(() => {
    const counts = new Map<string, { deliveries: number; items: Set<string> }>();
    // The default warehouse is listed even when every delivery names its own.
    if (rfq.defaultWarehouseId)
      counts.set(rfq.defaultWarehouseId, { deliveries: 0, items: new Set() });
    for (const entry of entries) {
      if (!entry.warehouseId) continue;
      const count = counts.get(entry.warehouseId) ?? { deliveries: 0, items: new Set<string>() };
      count.deliveries += 1;
      count.items.add(entry.line.id);
      counts.set(entry.warehouseId, count);
    }
    return [...counts].map(([id, count]) => ({ id, ...count }));
  }, [entries, rfq.defaultWarehouseId]);

  if (used.length === 0) return null;

  return (
    <Section title={t("warehousesTitle")} subtitle={t("warehousesHint")}>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-y border-zinc-200 text-left text-zinc-500 dark:border-white/10 dark:text-zinc-400">
            <tr>
              <th scope="col" className={`${detailStyles.th} first:pl-(--row-start)`}>
                {t("warehouseCode")}
              </th>
              <th scope="col" className={`${detailStyles.th} first:pl-(--row-start)`}>
                {t("warehouseName")}
              </th>
              <th
                scope="col"
                className={`${detailStyles.th} hidden first:pl-(--row-start) md:table-cell`}
              >
                {t("warehouseAddress")}
              </th>
              <th
                scope="col"
                className={`${detailStyles.th} hidden first:pl-(--row-start) sm:table-cell`}
              >
                <span className="sr-only">{t("defaultWarehouse")}</span>
              </th>
              <th
                scope="col"
                className={`${detailStyles.th} hidden text-right first:pl-(--row-start) sm:table-cell`}
              >
                {t("itemsShort")}
              </th>
              <th scope="col" className={`${detailStyles.th} text-right first:pl-(--row-start)`}>
                {t("deliveries")}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
            {used.map((row) => {
              const warehouse = warehouses.byId.get(row.id);
              const address = addressLines(warehouse?.address).join(", ");
              return (
                <tr key={row.id}>
                  <td
                    className={`${detailStyles.td} font-mono text-xs whitespace-nowrap first:pl-(--row-start)`}
                  >
                    {warehouse?.code ?? "…"}
                  </td>
                  <td className={`${detailStyles.td} first:pl-(--row-start)`}>
                    <TextLink
                      href={`/inventory/warehouses/${encodeURIComponent(row.id)}`}
                      className="block max-w-xs truncate font-medium"
                    >
                      {warehouse?.name ?? "…"}
                    </TextLink>
                  </td>
                  <td
                    className={`${detailStyles.td} hidden text-zinc-600 first:pl-(--row-start) md:table-cell dark:text-zinc-400`}
                  >
                    <span title={address || undefined} className="block max-w-lg truncate">
                      {address || "—"}
                    </span>
                  </td>
                  <td className={`${detailStyles.td} hidden first:pl-(--row-start) sm:table-cell`}>
                    {row.id === rfq.defaultWarehouseId && (
                      <Badge className="whitespace-nowrap">{t("useDefault")}</Badge>
                    )}
                  </td>
                  <td
                    className={`${detailStyles.td} hidden text-right tabular-nums first:pl-(--row-start) sm:table-cell`}
                  >
                    {row.items.size}
                  </td>
                  <td
                    className={`${detailStyles.td} text-right tabular-nums first:pl-(--row-start)`}
                  >
                    {row.deliveries}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Section>
  );
}
