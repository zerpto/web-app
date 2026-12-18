"use client";

import {
  DocumentPlusIcon,
  ListBulletIcon,
  PencilSquareIcon,
  ShoppingCartIcon,
} from "@heroicons/react/20/solid";
import clsx from "clsx";
import Decimal from "decimal.js";
import {
  DocAside,
  DocAsideSection,
  DocCard,
  DocFigure,
  DocFooter,
  DocumentPage,
  FactRows,
  Initials,
  lineTable,
} from "@zerpto/ui";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { NotFoundView } from "@/components/app/not-found-view";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { Badge } from "@/components/ui/badge";
import { type Column, DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { DEFAULT_TIMEZONE } from "@/lib/use-intl-options";
import { useDocAttachments } from "./attachments";
import { RecentActivityCard } from "./audit-log";
import {
  DocLink,
  PrimaryAction,
  billingOf,
  byStageOf,
  ordersOf,
  partFor,
  qtyIn,
  useDocMenu,
} from "./doc-page";
import {
  AUDIT_LOG,
  BY_ID,
  POSTED_DOCS,
  type Doc,
  GR_DETAILS,
  type GoodsReceiptDetails,
  type Line,
  VENDOR,
  isUnposted,
  PO_PATH,
  GR_PATH,
  newFromHref,
} from "./dummy-data";
import { FlowNav, STAGE_ICON } from "./flow-parts";
import { ItemCell, TableSearchBar, matchesQuery, staticList, tableCardBody } from "./line-table";
import { VendorPartyLine } from "./vendor-line";

const LIST_PATH = (po: string) => `${GR_PATH}?order=${encodeURIComponent(po)}`;

/** Receipts of the same order(s) posted before `doc`. */
function earlierReceipts(doc: Doc) {
  return POSTED_DOCS.filter(
    (other) =>
      other.stage === "goodsReceipt" &&
      other.id !== doc.id &&
      other.from.some((po) => doc.from.includes(po)) &&
      (other.date < doc.date || (other.date === doc.date && other.id < doc.id)),
  );
}

const BILLED_TONE = { billed: "success", partiallyBilled: "brand", notBilled: "neutral" } as const;

/** Document numbers as links, wrapping when there are several. */
function DocLinks({ docs }: { docs: Doc[] }) {
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-0.5">
      {docs.map((doc) => (
        <DocLink key={doc.id} doc={doc} className="font-mono" />
      ))}
    </span>
  );
}

const unitsOf = (doc: Doc) =>
  doc.lines.reduce((sum, line) => sum.plus(line.qty ?? "0"), new Decimal(0));

// ---------------------------------------------------------------------------------------------
// `/dummy/fulfillment/receipts/[id]`: one goods receipt.
// ---------------------------------------------------------------------------------------------

export function GoodsReceiptPage({ id, fromPo }: { id: string; fromPo?: string }) {
  const t = useTranslations("dummy.gr");
  const doc = BY_ID.get(id);
  const details = GR_DETAILS[id];
  const valid = !!doc && doc.stage === "goodsReceipt" && !!details;
  // Opened from a PO's receipt list: keep that PO in the trail.
  const po = valid && fromPo && doc.from.includes(fromPo) ? fromPo : undefined;

  useBreadcrumbTrail(
    !valid
      ? null
      : po
        ? [
            { label: t("crumb"), href: "/dummy" },
            { label: po, href: `${PO_PATH}/${encodeURIComponent(po)}` },
            { label: t("listCrumb"), href: LIST_PATH(po) },
            { label: id },
          ]
        : [{ label: t("crumb"), href: "/dummy" }, { label: id }],
  );
  if (!valid) return <NotFoundView />;
  return <GoodsReceiptView doc={doc} details={details} />;
}

function GoodsReceiptView({ doc, details }: { doc: Doc; details: GoodsReceiptDetails }) {
  const t = useTranslations("dummy");
  const tg = useTranslations("dummy.gr");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const attachments = useDocAttachments(doc);
  const menu = useDocMenu(tg("cancel"));
  const byStage = byStageOf(doc);
  const billing = billingOf(doc);
  const { bills } = billing;
  const orders = byStage.purchaseOrder.length;
  const receivedAt = new Date(details.receivedAt);
  const draft = isUnposted(doc);

  const icon = STAGE_ICON.goodsReceipt;
  const pills = (
    <>
      <Badge tone={draft ? "neutral" : "success"} dot>
        {draft ? t("statuses.draft") : tg("posted")}
      </Badge>
      {!draft && (
        <Badge tone={BILLED_TONE[billing.state]} dot>
          {tg(billing.state)}
        </Badge>
      )}
    </>
  );
  // A draft is edited; a posted receipt is billed while part of it is not billed yet.
  const action = draft ? (
    <PrimaryAction
      icon={PencilSquareIcon}
      label={t("po.actions.edit")}
      href={`${GR_PATH}/${encodeURIComponent(doc.id)}/edit`}
    />
  ) : (
    billing.state !== "billed" && (
      <PrimaryAction
        icon={DocumentPlusIcon}
        label={tg("createBill")}
        href={newFromHref("bill", doc.id)}
      />
    )
  );

  return (
    <DocumentPage
      icon={icon}
      kind={t("stages.goodsReceipt")}
      title={doc.id}
      pills={pills}
      tag={<Badge>{t("po.sampleData")}</Badge>}
      action={action}
      onPrint={() => {}}
      menu={menu}
      party={<VendorPartyLine code={doc.vendor} />}
      figures={
        <>
          <DocFigure
            label={tg("receivedValue")}
            value={formatMoney(doc.amount, VENDOR.currency)}
            note={orders > 1 ? tg("beforeTaxCovers", { count: orders }) : tg("beforeTax")}
          />
          <DocFigure
            label={tg("quantity")}
            value={tg("units", { count: unitsOf(doc).toNumber() })}
            note={tg("lineCount", { count: doc.lines.length })}
          />
          <DocFigure
            label={tg("receivedOn")}
            value={formatDay(doc.date)}
            note={tg("atTime", {
              time: format.dateTime(receivedAt, {
                timeStyle: "short",
                timeZone: DEFAULT_TIMEZONE,
              }),
              warehouse: details.warehouse,
            })}
          />
          <DocFigure
            label={tg("billedInto")}
            value={bills.length > 0 ? <DocLinks docs={bills} /> : "—"}
            note={
              draft
                ? tg("notPosted")
                : billing.state === "notBilled"
                  ? tg("notBilledYet")
                  : billing.state === "billed"
                    ? tg("allBilled")
                    : tg("partBilled", {
                        billed: formatMoney(billing.covered.toString(), VENDOR.currency),
                        total: formatMoney(doc.amount, VENDOR.currency),
                      })
            }
          />
        </>
      }
      flow={<FlowNav anchor={doc} byStage={byStage} current="goodsReceipt" compact />}
      main={
        <>
          <ReceivedItemsCard doc={doc} notes={details.notes} />
          {attachments.card}
        </>
      }
      aside={<AboutReceipt doc={doc} details={details} />}
      after={<RecentActivityCard events={AUDIT_LOG[doc.id] ?? []} />}
      // While a file is open, the preview sits beside the menu; the shell moves the page right
      // of it.
      overlay={attachments.preview}
    />
  );
}

type ReceivedRow = {
  /** Line number on the receipt, kept while a search hides other lines. */
  no: number;
  line: Line;
  po: Doc;
  ordered: Decimal;
  before: Decimal;
  now: Decimal;
  outstanding: Decimal;
};

type GroupBy = "order" | "item";

type Search = { query: string; setQuery: (value: string) => void };

const outstandingTone = (row: ReceivedRow) =>
  row.outstanding.isZero()
    ? "text-accent-700 dark:text-accent-400"
    : "font-medium text-zinc-900 dark:text-white";
const muted = "text-zinc-600 dark:text-zinc-300";

/**
 * What arrived, line by line, against its order, in the shared list table: ordered, received
 * before, this receipt, and what is still to come. This receipt's quantity is the one to read, so
 * it stands out. Every figure is relative to the line's order. The search finds items, codes and
 * order numbers.
 *
 * A receipt that covers several orders can show its lines two ways: by order (a table per order,
 * under its heading and subtotal), or by item (one row per item, its orders in their own column;
 * an item two orders bought lists both, each figure beside its order).
 */
function ReceivedItemsCard({ doc, notes }: { doc: Doc; notes: string[] }) {
  const t = useTranslations("dummy.gr");
  const formatMoney = useFormatMoney();
  const [groupBy, setGroupBy] = useState<GroupBy>("order");
  const [query, setQuery] = useState("");
  const orders = ordersOf(doc);
  const earlier = earlierReceipts(doc);
  const multi = orders.length > 1;

  let no = 0;
  const lines: ReceivedRow[] = orders.flatMap((po) =>
    partFor(doc, po.id).lines.map((line) => {
      const ordered = new Decimal(po.lines.find((l) => l.item === line.item)?.qty ?? "0");
      const before = qtyIn(earlier, line.item, po.id);
      const now = new Decimal(line.qty ?? "0");
      const outstanding = Decimal.max(0, ordered.minus(before).minus(now));
      return { no: ++no, line, po, ordered, before, now, outstanding };
    }),
  );
  const search = { query, setQuery };

  return (
    <DocCard
      title={t("items")}
      subtitle={
        multi
          ? t("linesFromOrders", { lines: doc.lines.length, orders: orders.length })
          : t("lineCount", { count: doc.lines.length })
      }
      actions={
        multi && (
          <SegmentedControl<GroupBy>
            size="sm"
            label={t("groupBy")}
            value={groupBy}
            onChange={setGroupBy}
            options={(["order", "item"] as const).map((value) => ({
              value,
              label: t(`groupByOptions.${value}`),
            }))}
          />
        )
      }
      bodyClassName={tableCardBody}
    >
      {multi && groupBy === "item" ? (
        <LinesByItem lines={lines} search={search} />
      ) : (
        <LinesByOrder orders={orders} lines={lines} headings={multi} search={search} />
      )}

      <DocFooter
        notesTitle={t("warehouseNotes")}
        notes={notes}
        totals={[
          ...(multi
            ? orders.map((po) => ({
                label: po.id,
                value: formatMoney(partFor(doc, po.id).amount.toString(), VENDOR.currency),
                mono: true,
              }))
            : []),
          {
            label: t("totalValue"),
            value: formatMoney(doc.amount, VENDOR.currency),
            emphasis: "grand" as const,
          },
        ]}
        totalsNote={t("beforeTax")}
      />
    </DocCard>
  );
}

function useNumber() {
  const format = useFormatter();
  return (value: Decimal | string) => format.number(new Decimal(value).toNumber());
}

/** The columns both views share around the figures: the number and the item. */
function useItemColumns<T extends { no: number; line: Line }>(): Column<T>[] {
  const t = useTranslations("dummy.gr");
  return [
    {
      id: "no",
      header: "#",
      narrow: true,
      cell: (row) => <span className="text-zinc-400 tabular-nums">{row.no}</span>,
    },
    {
      id: "item",
      header: t("item"),
      cell: (row) => <ItemCell description={row.line.description} code={row.line.item} />,
    },
    {
      id: "code",
      header: t("code"),
      hideBelow: "xl",
      cell: (row) => (
        <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
          {row.line.item}
        </span>
      ),
    },
  ];
}

/**
 * Lines grouped by order. One order: one table with its search. Several (`headings`): one search
 * over all of them, then a table per order under its heading and subtotal; an order with no line
 * matching the search is left out.
 */
function LinesByOrder({
  orders,
  lines,
  headings,
  search,
}: {
  orders: Doc[];
  lines: ReceivedRow[];
  headings: boolean;
  search: Search;
}) {
  const t = useTranslations("dummy.gr");
  const tl = useTranslations("dummy.lines");
  const number = useNumber();
  const { query, setQuery } = search;
  const filtered = query.trim() !== "";
  const shown = lines.filter((row) =>
    matchesQuery(query, row.line.description, row.line.item, row.po.id),
  );
  const columns: Column<ReceivedRow>[] = [
    ...useItemColumns<ReceivedRow>(),
    {
      id: "ordered",
      header: t("ordered"),
      align: "right",
      hideBelow: "md",
      cell: (row) => (
        <span className={muted}>
          {number(row.ordered)} {row.line.unit}
        </span>
      ),
    },
    {
      id: "before",
      header: t("receivedBefore"),
      align: "right",
      hideBelow: "md",
      cell: (row) => (
        <span className={muted}>{row.before.isZero() ? "—" : number(row.before)}</span>
      ),
    },
    {
      id: "now",
      header: t("thisReceipt"),
      align: "right",
      cell: (row) => (
        <span className={lineTable.chip}>
          {number(row.now)} {row.line.unit}
        </span>
      ),
    },
    {
      id: "outstanding",
      header: t("outstanding"),
      align: "right",
      hideBelow: "sm",
      cell: (row) => (
        <span className={outstandingTone(row)}>
          {row.outstanding.isZero() ? t("complete") : number(row.outstanding)}
        </span>
      ),
    },
    {
      id: "amount",
      header: t("amount", { currency: VENDOR.currency }),
      align: "right",
      cell: (row) => (
        <span className="font-medium text-zinc-900 dark:text-white">{number(row.line.amount)}</span>
      ),
    },
  ];
  const table = (
    rows: ReceivedRow[],
    extra: Partial<Parameters<typeof DataTable<ReceivedRow>>[0]>,
  ) => (
    <DataTable
      list={staticList(rows)}
      columns={columns}
      rowKey={(row) => `${row.po.id}-${row.line.item}`}
      empty={<EmptyState icon={ListBulletIcon} title={tl("none")} />}
      filtered={filtered}
      {...extra}
    />
  );

  if (!headings) {
    return table(shown, {
      isSearchable: true,
      searchValue: query,
      onSearchChange: setQuery,
      searchPlaceholder: tl("searchOrders"),
    });
  }

  const groups = orders
    .map((po) => {
      const rows = shown.filter((row) => row.po.id === po.id);
      const all = lines.filter((row) => row.po.id === po.id);
      const subtotal = all.reduce((sum, row) => sum.plus(row.line.amount), new Decimal(0));
      return { po, rows, count: all.length, subtotal };
    })
    .filter((group) => group.rows.length > 0);

  return (
    <>
      <TableSearchBar value={query} onChange={setQuery} placeholder={tl("searchOrders")} />
      {groups.length === 0
        ? table([], {})
        : groups.map(({ po, rows, count, subtotal }) => (
            <div key={po.id}>
              {table(rows, {
                toolbar: (
                  <>
                    <OrderHeading po={po} lines={count} />
                    <span className="shrink-0 text-[13px] font-semibold text-zinc-900 tabular-nums dark:text-white">
                      {number(subtotal)}
                    </span>
                  </>
                ),
              })}
            </div>
          ))}
    </>
  );
}

/**
 * One row per item, its orders in their own column. An item from two orders lists both there,
 * and each figure cell lists one value per order, on the same line as its order (the only rows
 * taller than one line).
 */
function LinesByItem({ lines, search }: { lines: ReceivedRow[]; search: Search }) {
  const t = useTranslations("dummy.gr");
  const tl = useTranslations("dummy.lines");
  const number = useNumber();
  const { query, setQuery } = search;
  const items = [...new Set(lines.map((row) => row.line.item))].map((item, i) => {
    const parts = lines.filter((row) => row.line.item === item);
    return { no: i + 1, line: parts[0].line, parts };
  });
  type ItemRow = (typeof items)[number];
  const shown = items.filter(({ line, parts }) =>
    matchesQuery(query, line.description, line.item, ...parts.map((row) => row.po.id)),
  );
  // One line per order inside a cell, the same height in every column so they line up.
  const stack = (
    parts: ReceivedRow[],
    cell: (row: ReceivedRow) => React.ReactNode,
    align = "justify-end",
  ) => (
    <div className="space-y-0.5">
      {parts.map((row) => (
        <div key={row.po.id} className={clsx("flex h-5 items-center whitespace-nowrap", align)}>
          {cell(row)}
        </div>
      ))}
    </div>
  );
  const columns: Column<ItemRow>[] = [
    ...useItemColumns<ItemRow>(),
    {
      id: "order",
      header: t("order"),
      cell: ({ parts }) =>
        stack(parts, (row) => <DocLink doc={row.po} className="font-mono" />, "justify-start"),
    },
    {
      id: "ordered",
      header: t("ordered"),
      align: "right",
      hideBelow: "md",
      cell: ({ parts }) => (
        <span className={muted}>
          {stack(parts, (row) => `${number(row.ordered)} ${row.line.unit ?? ""}`)}
        </span>
      ),
    },
    {
      id: "before",
      header: t("receivedBefore"),
      align: "right",
      hideBelow: "md",
      cell: ({ parts }) => (
        <span className={muted}>
          {stack(parts, (row) => (row.before.isZero() ? "—" : number(row.before)))}
        </span>
      ),
    },
    {
      id: "now",
      header: t("thisReceipt"),
      align: "right",
      cell: ({ parts }) =>
        stack(parts, (row) => (
          <span className={lineTable.chip}>
            {number(row.now)} {row.line.unit}
          </span>
        )),
    },
    {
      id: "outstanding",
      header: t("outstanding"),
      align: "right",
      hideBelow: "sm",
      cell: ({ parts }) =>
        stack(parts, (row) => (
          <span className={outstandingTone(row)}>
            {row.outstanding.isZero() ? t("complete") : number(row.outstanding)}
          </span>
        )),
    },
    {
      id: "amount",
      header: t("amount", { currency: VENDOR.currency }),
      align: "right",
      cell: ({ parts }) => (
        <span className="font-medium text-zinc-900 dark:text-white">
          {stack(parts, (row) => number(row.line.amount))}
        </span>
      ),
    },
  ];

  return (
    <DataTable
      list={staticList(shown)}
      columns={columns}
      rowKey={(row) => row.line.item}
      rowClassName={() => "align-top"}
      empty={<EmptyState icon={ListBulletIcon} title={tl("none")} />}
      filtered={query.trim() !== ""}
      isSearchable
      searchValue={query}
      onSearchChange={setQuery}
      searchPlaceholder={tl("searchOrders")}
    />
  );
}

/** The header of one order's group of lines (group by order). */
function OrderHeading({ po, lines }: { po: Doc; lines: number }) {
  const t = useTranslations("dummy.gr");
  const formatDay = useFormatDay();
  return (
    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-zinc-500 dark:text-zinc-400">
      <ShoppingCartIcon aria-hidden="true" className="size-4 shrink-0 text-zinc-400" />
      <DocLink doc={po} className="font-mono font-semibold text-zinc-900 dark:text-white" />
      <span className="text-xs">{t("orderGroup", { date: formatDay(po.date), count: lines })}</span>
    </span>
  );
}

function AboutReceipt({ doc, details }: { doc: Doc; details: GoodsReceiptDetails }) {
  const t = useTranslations("dummy.gr");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const orders = ordersOf(doc);

  return (
    <DocAside title={t("about")}>
      <DocAsideSection title={t("fromOrders", { count: orders.length })}>
        <FactRows
          rows={orders.map((po) => [
            formatDay(po.date),
            <DocLink key={po.id} doc={po} className="font-mono" />,
          ])}
        />
      </DocAsideSection>
      <DocAsideSection title={t("receiving")}>
        <FactRows
          rows={[
            [t("warehouse"), details.warehouse],
            [
              t("receivedAt"),
              format.dateTime(new Date(details.receivedAt), {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: DEFAULT_TIMEZONE,
              }),
            ],
          ]}
        />
        <div className="mt-3 flex items-center gap-3">
          <Initials name={details.receivedBy.name} className="size-8 text-[11px]" />
          <div className="min-w-0">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("receivedBy")}</p>
            <p className="text-sm font-medium text-zinc-900 dark:text-white">
              {details.receivedBy.name}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{details.receivedBy.title}</p>
          </div>
        </div>
      </DocAsideSection>
      <DocAsideSection title={t("delivery")}>
        <FactRows
          rows={[
            [
              t("deliveryNote"),
              <span key="note" className="font-mono">
                {details.deliveryNote || "—"}
              </span>,
            ],
            [t("vehicle"), details.vehicle],
          ]}
        />
      </DocAsideSection>
    </DocAside>
  );
}
