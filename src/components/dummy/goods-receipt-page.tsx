"use client";

import {
  ArrowsRightLeftIcon,
  DocumentPlusIcon,
  ShoppingCartIcon,
  TruckIcon,
} from "@heroicons/react/20/solid";
import clsx from "clsx";
import Decimal from "decimal.js";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { NotFoundView } from "@/components/app/not-found-view";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { Badge } from "@/components/ui/badge";
import { PageContainer } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { DEFAULT_TIMEZONE } from "@/lib/use-intl-options";
import { useDocAttachments } from "./attachments";
import { RecentActivityCard } from "./audit-log";
import {
  BandHeading,
  DocLink,
  DocBody,
  DocHeaderCard,
  FactRows,
  LineItemCells,
  LineItemHeads,
  PanelSection,
  PrimaryAction,
  SidePanel,
  StickyDocBar,
  billingOf,
  byStageOf,
  lineTable,
  ordersOf,
  partFor,
  qtyIn,
  ratio,
  useScrolledPast,
} from "./doc-page";
import {
  AUDIT_LOG,
  BY_ID,
  DOCS,
  type Doc,
  GR_DETAILS,
  type GoodsReceiptDetails,
  type Line,
  VENDOR,
  billsOf,
  receiptsOf,
} from "./dummy-data";
import { FlowNav, STAGE_ICON } from "./flow-parts";
import { Card, Figure, Initials, ProgressBar, VendorLine } from "./po-parts";

const LIST_PATH = (po: string) => `/dummy/po/${encodeURIComponent(po)}/gr`;

/** Receipts of the same order(s) posted before `doc`. */
function earlierReceipts(doc: Doc) {
  return DOCS.filter(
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
// `/dummy/gr/[gr]`: one goods receipt.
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
            { label: po, href: `/dummy/po/${encodeURIComponent(po)}` },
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
  const [headerRef, headerGone] = useScrolledPast<HTMLDivElement>();
  const attachments = useDocAttachments(doc);
  const byStage = byStageOf(doc);
  const billing = billingOf(doc);
  const { bills } = billing;
  const orders = byStage.purchaseOrder.length;
  const receivedAt = new Date(details.receivedAt);

  const icon = STAGE_ICON.goodsReceipt;
  const pills = (
    <>
      <Badge tone="success" dot>
        {tg("posted")}
      </Badge>
      <Badge tone={BILLED_TONE[billing.state]} dot>
        {tg(billing.state)}
      </Badge>
    </>
  );
  // Inert in the dummy: the next step while part of the receipt is not billed yet.
  const action = billing.state !== "billed" && (
    <PrimaryAction icon={DocumentPlusIcon} label={tg("createBill")} />
  );

  return (
    // While a file is open, the preview sits beside the menu; the shell moves the page right of it.
    <>
      <PageContainer className="mx-auto max-w-[90rem] pt-6 pb-10">
        <StickyDocBar
          visible={headerGone}
          icon={icon}
          title={doc.id}
          pills={pills}
          action={action}
        />

        <div ref={headerRef}>
          <DocHeaderCard
            icon={icon}
            kind={t("stages.goodsReceipt")}
            title={doc.id}
            pills={pills}
            action={action}
            cancelLabel={tg("cancel")}
            vendor={<VendorLine />}
            figures={
              <>
                <Figure
                  size="lg"
                  label={tg("receivedValue")}
                  value={formatMoney(doc.amount, VENDOR.currency)}
                  note={orders > 1 ? tg("beforeTaxCovers", { count: orders }) : tg("beforeTax")}
                />
                <Figure
                  size="lg"
                  label={tg("quantity")}
                  value={tg("units", { count: unitsOf(doc).toNumber() })}
                  note={tg("lineCount", { count: doc.lines.length })}
                />
                <Figure
                  size="lg"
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
                <Figure
                  size="lg"
                  label={tg("billedInto")}
                  value={bills.length > 0 ? <DocLinks docs={bills} /> : "—"}
                  note={
                    billing.state === "notBilled"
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
          />
        </div>

        <DocBody
          main={
            <>
              <ReceivedItemsCard doc={doc} notes={details.notes} />
              {attachments.card}
            </>
          }
          aside={<AboutReceipt doc={doc} details={details} />}
          after={<RecentActivityCard events={AUDIT_LOG[doc.id] ?? []} />}
        />
      </PageContainer>
      {attachments.preview}
    </>
  );
}

type ReceivedRow = {
  line: Line;
  po: Doc;
  ordered: Decimal;
  before: Decimal;
  now: Decimal;
  outstanding: Decimal;
};

type GroupBy = "order" | "item";

const { th, td } = lineTable;
const outstandingTone = (row: ReceivedRow) =>
  row.outstanding.isZero()
    ? "text-accent-700 dark:text-accent-400"
    : "font-medium text-zinc-900 dark:text-white";

/**
 * What arrived, line by line, against its order: ordered, received before, this receipt, and what
 * is still to come. This receipt's quantity is the one to read, so it stands out. Every figure is
 * relative to the line's order.
 *
 * A receipt that covers several orders can show its lines two ways: by order (a group per order,
 * with its subtotal), or by item (one row per item, its orders in their own column; an item two
 * orders bought lists both, each figure beside its order).
 */
function ReceivedItemsCard({ doc, notes }: { doc: Doc; notes: string[] }) {
  const t = useTranslations("dummy.gr");
  const formatMoney = useFormatMoney();
  const [groupBy, setGroupBy] = useState<GroupBy>("order");
  const orders = ordersOf(doc);
  const earlier = earlierReceipts(doc);
  const multi = orders.length > 1;

  const lines: ReceivedRow[] = orders.flatMap((po) =>
    partFor(doc, po.id).lines.map((line) => {
      const ordered = new Decimal(po.lines.find((l) => l.item === line.item)?.qty ?? "0");
      const before = qtyIn(earlier, line.item, po.id);
      const now = new Decimal(line.qty ?? "0");
      const outstanding = Decimal.max(0, ordered.minus(before).minus(now));
      return { line, po, ordered, before, now, outstanding };
    }),
  );

  return (
    <Card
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
      bodyClassName={lineTable.body}
    >
      {multi && groupBy === "item" ? (
        <LinesByItem lines={lines} />
      ) : (
        <LinesByOrder orders={orders} lines={lines} headings={multi} />
      )}

      <div className="grid gap-6 border-t border-zinc-200 px-5 py-4 md:grid-cols-[minmax(0,1fr)_18rem] dark:border-white/10">
        <div>
          <BandHeading>{t("warehouseNotes")}</BandHeading>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-[13px] text-zinc-700 marker:text-zinc-400 dark:text-zinc-300">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
        <dl className="text-sm tabular-nums">
          {multi &&
            orders.map((po) => (
              <div key={po.id} className="flex justify-between py-0.5">
                <dt className="font-mono text-xs text-zinc-500 dark:text-zinc-400">{po.id}</dt>
                <dd>{formatMoney(partFor(doc, po.id).amount.toString(), VENDOR.currency)}</dd>
              </div>
            ))}
          <div
            className={clsx(
              "flex justify-between text-base font-semibold text-zinc-900 dark:text-white",
              multi
                ? "mt-2 border-t border-zinc-200 pt-2 dark:border-white/10"
                : "border-t border-zinc-200 pt-2 md:border-t-0 md:pt-0 dark:border-white/10",
            )}
          >
            <dt>{t("totalValue")}</dt>
            <dd>{formatMoney(doc.amount, VENDOR.currency)}</dd>
          </div>
          <p className="mt-1 text-right text-xs text-zinc-500 dark:text-zinc-400">
            {t("beforeTax")}
          </p>
        </dl>
      </div>
    </Card>
  );
}

function useNumber() {
  const format = useFormatter();
  return (value: Decimal | string) => format.number(new Decimal(value).toNumber());
}

/** Lines grouped by order: a header row per order (with `headings`), then its items. */
function LinesByOrder({
  orders,
  lines,
  headings,
}: {
  orders: Doc[];
  lines: ReceivedRow[];
  headings: boolean;
}) {
  const t = useTranslations("dummy.gr");
  const number = useNumber();
  let no = 0;
  const groups = orders.map((po) => {
    const rows = lines.filter((row) => row.po.id === po.id).map((row) => ({ ...row, no: ++no }));
    const subtotal = rows.reduce((sum, row) => sum.plus(row.line.amount), new Decimal(0));
    return { po, rows, subtotal };
  });
  const groupRow =
    "border-b border-zinc-200 bg-zinc-50/60 dark:border-white/10 dark:bg-white/[0.02]";

  return (
    <>
      <div className={lineTable.wrap["2xl"]}>
        <table className={lineTable.table}>
          <thead>
            <tr>
              <th scope="col" className={clsx(th, lineTable.first)}>
                #
              </th>
              <LineItemHeads item={t("item")} code={t("code")} />
              <th scope="col" className={clsx(th, "w-24 text-right")}>
                {t("ordered")}
              </th>
              <th scope="col" className={clsx(th, "w-24 text-right")}>
                {t("receivedBefore")}
              </th>
              <th scope="col" className={clsx(th, "w-28 text-right")}>
                {t("thisReceipt")}
              </th>
              <th scope="col" className={clsx(th, "w-24 text-right")}>
                {t("outstanding")}
              </th>
              <th scope="col" className={clsx(th, lineTable.last, "w-32 text-right")}>
                {t("amount", { currency: VENDOR.currency })}
              </th>
            </tr>
          </thead>
          {groups.map(({ po, rows, subtotal }) => (
            <tbody key={po.id}>
              {headings && (
                <tr className={groupRow}>
                  <th
                    scope="colgroup"
                    colSpan={6}
                    className="py-1.5 pr-3 pl-5 text-left text-[13px] font-normal"
                  >
                    <OrderHeading po={po} lines={rows.length} />
                  </th>
                  {/* Stands in for the code column, which shows only when the card is wide. */}
                  <td className="hidden @4xl/lines:table-cell" />
                  <td className="py-1.5 pr-5 text-right text-[13px] font-semibold text-zinc-900 tabular-nums dark:text-white">
                    {number(subtotal)}
                  </td>
                </tr>
              )}
              {rows.map((row) => (
                <tr key={row.line.item} className={lineTable.row}>
                  <td className={clsx(td, lineTable.first, "text-zinc-400 tabular-nums")}>
                    {row.no}
                  </td>
                  <LineItemCells line={row.line} />
                  <td
                    className={clsx(
                      td,
                      "text-right whitespace-nowrap text-zinc-600 tabular-nums dark:text-zinc-300",
                    )}
                  >
                    {number(row.ordered)} {row.line.unit}
                  </td>
                  <td
                    className={clsx(td, "text-right text-zinc-600 tabular-nums dark:text-zinc-300")}
                  >
                    {row.before.isZero() ? "—" : number(row.before)}
                  </td>
                  <td className={clsx(td, "text-right")}>
                    <span className={lineTable.chip}>
                      {number(row.now)} {row.line.unit}
                    </span>
                  </td>
                  <td className={clsx(td, "text-right tabular-nums", outstandingTone(row))}>
                    {row.outstanding.isZero() ? t("complete") : number(row.outstanding)}
                  </td>
                  <td
                    className={clsx(
                      td,
                      lineTable.last,
                      "text-right font-medium text-zinc-900 tabular-nums dark:text-white",
                    )}
                  >
                    {number(row.line.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>

      <div className="border-t border-zinc-200 @2xl/lines:hidden dark:border-white/10">
        {groups.map(({ po, rows, subtotal }) => (
          <section key={po.id}>
            {headings && (
              <div
                className={clsx(
                  groupRow,
                  "flex items-center justify-between gap-3 px-5 py-1.5 text-[13px]",
                )}
              >
                <OrderHeading po={po} lines={rows.length} />
                <span className="shrink-0 font-semibold tabular-nums">{number(subtotal)}</span>
              </div>
            )}
            <ul className="divide-y divide-zinc-100 dark:divide-white/5">
              {rows.map((row) => (
                <li key={row.line.item} className={lineTable.item}>
                  <div className="flex justify-between gap-3">
                    <p className="min-w-0 truncate font-medium text-zinc-900 dark:text-white">
                      <span className="mr-1.5 font-normal text-zinc-400 tabular-nums">
                        {row.no}
                      </span>
                      {row.line.description}
                    </p>
                    <span className={clsx(lineTable.chip, "shrink-0")}>
                      {number(row.now)} {row.line.unit}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                    <span className="mr-3 font-mono text-[11px]">{row.line.item}</span>
                    {t("mobileLine", {
                      ordered: number(row.ordered),
                      before: number(row.before),
                      outstanding: number(row.outstanding),
                    })}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

/**
 * One row per item, its orders in their own column. An item from two orders lists both there,
 * and each figure cell lists one value per order, on the same line as its order (the only rows
 * taller than one line).
 */
function LinesByItem({ lines }: { lines: ReceivedRow[] }) {
  const t = useTranslations("dummy.gr");
  const number = useNumber();
  const items = [...new Set(lines.map((row) => row.line.item))].map((item, i) => {
    const parts = lines.filter((row) => row.line.item === item);
    return { no: i + 1, line: parts[0].line, parts };
  });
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

  return (
    <>
      <div className={lineTable.wrap["3xl"]}>
        <table className={lineTable.table}>
          <thead>
            <tr>
              <th scope="col" className={clsx(th, lineTable.first)}>
                #
              </th>
              <LineItemHeads item={t("item")} code={t("code")} />
              <th scope="col" className={clsx(th, "w-32")}>
                {t("order")}
              </th>
              <th scope="col" className={clsx(th, "w-24 text-right")}>
                {t("ordered")}
              </th>
              <th scope="col" className={clsx(th, "w-24 text-right")}>
                {t("receivedBefore")}
              </th>
              <th scope="col" className={clsx(th, "w-28 text-right")}>
                {t("thisReceipt")}
              </th>
              <th scope="col" className={clsx(th, "w-24 text-right")}>
                {t("outstanding")}
              </th>
              <th scope="col" className={clsx(th, lineTable.last, "w-32 text-right")}>
                {t("amount", { currency: VENDOR.currency })}
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map(({ no, line, parts }) => (
              <tr key={line.item} className={clsx(lineTable.row, "align-top")}>
                <td className={clsx(td, lineTable.first, "text-zinc-400 tabular-nums")}>{no}</td>
                <LineItemCells line={line} />
                <td className={td}>
                  {stack(
                    parts,
                    (row) => (
                      <DocLink doc={row.po} className="font-mono" />
                    ),
                    "justify-start",
                  )}
                </td>
                <td className={clsx(td, "text-zinc-600 tabular-nums dark:text-zinc-300")}>
                  {stack(parts, (row) => `${number(row.ordered)} ${row.line.unit ?? ""}`)}
                </td>
                <td className={clsx(td, "text-zinc-600 tabular-nums dark:text-zinc-300")}>
                  {stack(parts, (row) => (row.before.isZero() ? "—" : number(row.before)))}
                </td>
                <td className={td}>
                  {stack(parts, (row) => (
                    <span className={lineTable.chip}>
                      {number(row.now)} {row.line.unit}
                    </span>
                  ))}
                </td>
                <td className={clsx(td, "tabular-nums")}>
                  {stack(parts, (row) => (
                    <span className={outstandingTone(row)}>
                      {row.outstanding.isZero() ? t("complete") : number(row.outstanding)}
                    </span>
                  ))}
                </td>
                <td
                  className={clsx(
                    td,
                    lineTable.last,
                    "font-medium text-zinc-900 tabular-nums dark:text-white",
                  )}
                >
                  {stack(parts, (row) => number(row.line.amount))}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className={lineTable.list["3xl"]}>
        {items.map(({ no, line, parts }) => (
          <li key={line.item} className={lineTable.item}>
            <p className="truncate font-medium text-zinc-900 dark:text-white">
              <span className="mr-1.5 font-normal text-zinc-400 tabular-nums">{no}</span>
              {line.description}
            </p>
            {parts.map((row) => (
              <div
                key={row.po.id}
                className="mt-0.5 flex items-center justify-between gap-3 text-xs text-zinc-500 tabular-nums dark:text-zinc-400"
              >
                <span className="min-w-0 truncate">
                  <DocLink doc={row.po} className="mr-3 font-mono" />
                  {t("mobileLine", {
                    ordered: number(row.ordered),
                    before: number(row.before),
                    outstanding: number(row.outstanding),
                  })}
                </span>
                <span className={clsx(lineTable.chip, "shrink-0 text-[13px]")}>
                  {number(row.now)} {row.line.unit}
                </span>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </>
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
    <SidePanel title={t("about")}>
      <PanelSection title={t("fromOrders", { count: orders.length })}>
        <FactRows
          rows={orders.map((po) => [
            formatDay(po.date),
            <DocLink key={po.id} doc={po} className="font-mono" />,
          ])}
        />
      </PanelSection>
      <PanelSection title={t("receiving")}>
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
      </PanelSection>
      <PanelSection title={t("delivery")}>
        <FactRows
          rows={[
            [
              t("deliveryNote"),
              <span key="note" className="font-mono">
                {details.deliveryNote}
              </span>,
            ],
            [t("vehicle"), details.vehicle],
          ]}
        />
      </PanelSection>
    </SidePanel>
  );
}

// ---------------------------------------------------------------------------------------------
// `/dummy/po/[po]/gr`: a purchase order's goods receipts (two or more; one redirects).
// ---------------------------------------------------------------------------------------------

export function GoodsReceiptListPage({ po: poId }: { po: string }) {
  const t = useTranslations("dummy.gr");
  const po = BY_ID.get(poId);
  const valid = !!po && po.stage === "purchaseOrder";

  useBreadcrumbTrail(
    valid
      ? [
          { label: t("crumb"), href: "/dummy" },
          { label: poId, href: `/dummy/po/${encodeURIComponent(poId)}` },
          { label: t("listCrumb") },
        ]
      : null,
  );
  if (!valid) return <NotFoundView />;
  return <GoodsReceiptList po={po} />;
}

function GoodsReceiptList({ po }: { po: Doc }) {
  const t = useTranslations("dummy");
  const tg = useTranslations("dummy.gr");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const byStage = byStageOf(po);
  const receipts = receiptsOf(po);
  const number = (value: Decimal) => format.number(value.toNumber());

  const lines = po.lines.map((line) => {
    const ordered = new Decimal(line.qty ?? "0");
    const received = qtyIn(receipts, line.item, po.id);
    return { line, ordered, received, outstanding: Decimal.max(0, ordered.minus(received)) };
  });
  const ordered = lines.reduce((sum, l) => sum.plus(l.ordered), new Decimal(0));
  const received = lines.reduce(
    (sum, l) => sum.plus(Decimal.min(l.received, l.ordered)),
    new Decimal(0),
  );
  const share = ratio(received, ordered);
  const last = receipts.at(-1);
  const Icon = STAGE_ICON.goodsReceipt;
  const th = "py-2.5 text-[11px] font-semibold tracking-wide uppercase";

  return (
    <PageContainer className="mx-auto max-w-[90rem] pt-6 pb-10">
      {/* The order in context: whose receipts these are and how far receiving has got. */}
      <Card className="@container" bodyClassName="">
        <div className="flex flex-col gap-4 px-5 pt-5 pb-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <span className="bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/30 grid size-10 shrink-0 place-items-center rounded-lg ring-1 ring-inset">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {tg("listOf")} <DocLink doc={po} className="font-mono" />
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
                    {tg("listTitle")}
                  </h1>
                  <Badge tone={po.tone} dot>
                    {t(`statuses.${po.status}` as Parameters<typeof t>[0])}
                  </Badge>
                  <Badge>{t("po.sampleData")}</Badge>
                </div>
              </div>
            </div>
            {share < 1 && <PrimaryAction icon={TruckIcon} label={t("po.actions.receiveGoods")} />}
          </div>
          <VendorLine />
        </div>

        <div className="border-t border-zinc-200 pt-4 dark:border-white/10">
          <FlowNav
            anchor={po}
            byStage={byStage}
            current="goodsReceipt"
            compact
            markAnchor={false}
          />
        </div>

        <div className="grid grid-cols-1 gap-x-8 gap-y-5 border-t border-zinc-200 px-5 py-4 @lg:grid-cols-2 @4xl:grid-cols-4 dark:border-white/10">
          <Figure
            size="lg"
            label={tg("received")}
            value={`${Math.round(share * 100)}%`}
            bars={[{ label: tg("ofOrder"), value: share }]}
          />
          <Figure
            size="lg"
            label={tg("receipts")}
            value={receipts.length}
            note={
              receipts.length > 0 ? tg("unitsTotal", { count: received.toNumber() }) : undefined
            }
          />
          <Figure
            size="lg"
            label={tg("stillToCome")}
            value={tg("units", { count: ordered.minus(received).toNumber() })}
            note={tg("ofUnits", { count: ordered.toNumber() })}
          />
          <Figure
            size="lg"
            label={tg("lastReceived")}
            value={last ? formatDay(last.date) : "—"}
            note={last?.id}
          />
        </div>
      </Card>

      {/* The receipts, oldest first. */}
      <Card
        className="mt-4"
        title={tg("listTitle")}
        subtitle={tg("receiptCount", { count: receipts.length })}
        bodyClassName=""
      >
        {receipts.length === 0 ? (
          <p className="px-5 pb-6 text-sm text-zinc-500 dark:text-zinc-400">{tg("none")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] border-collapse text-[13px]">
              <thead>
                <tr className="border-y border-zinc-200 bg-zinc-50 text-left text-zinc-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-400">
                  <th scope="col" className={clsx(th, "pr-4 pl-5")}>
                    {tg("number")}
                  </th>
                  <th scope="col" className={clsx(th, "pr-4")}>
                    {tg("receivedOn")}
                  </th>
                  <th scope="col" className={clsx(th, "pr-4")}>
                    {tg("warehouse")}
                  </th>
                  <th scope="col" className={clsx(th, "pr-4")}>
                    {tg("receivedBy")}
                  </th>
                  <th scope="col" className={clsx(th, "pr-4 text-right")}>
                    {tg("quantity")}
                  </th>
                  <th scope="col" className={clsx(th, "pr-4")}>
                    {tg("bill")}
                  </th>
                  <th scope="col" className={clsx(th, "pr-5 text-right")}>
                    {tg("value", { currency: VENDOR.currency })}
                  </th>
                </tr>
              </thead>
              <tbody>
                {receipts.map((gr) => {
                  const details = GR_DETAILS[gr.id];
                  // This order's part of the receipt may be on several bills.
                  const bills = billsOf(gr).filter((bill) =>
                    bill.lines.some((line) => line.gr === gr.id && line.po === po.id),
                  );
                  // A receipt can cover other orders too: count only this order's part of it.
                  const part = partFor(gr, po.id);
                  const others = ordersOf(gr).filter((other) => other.id !== po.id);
                  return (
                    <tr
                      key={gr.id}
                      className="border-b border-dashed border-zinc-300 last:border-b-0 dark:border-white/15"
                    >
                      <td className="py-3 pr-4 pl-5">
                        <DocLink
                          doc={gr}
                          query={`?po=${encodeURIComponent(po.id)}`}
                          className="font-mono font-semibold text-zinc-900 dark:text-white"
                        />
                        {others.length > 0 && (
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-1 text-xs text-zinc-500 dark:text-zinc-400">
                            <ArrowsRightLeftIcon aria-hidden="true" className="size-3.5" />
                            {tg("sharedWith")}
                            {others.map((other) => (
                              <DocLink
                                key={other.id}
                                doc={other}
                                className="font-mono text-zinc-500 dark:text-zinc-400"
                              />
                            ))}
                          </p>
                        )}
                      </td>
                      <td className="py-3 pr-4 tabular-nums">{formatDay(gr.date)}</td>
                      <td className="py-3 pr-4">{details?.warehouse ?? "—"}</td>
                      <td className="py-3 pr-4">
                        {details ? (
                          <span className="flex items-center gap-2">
                            <Initials
                              name={details.receivedBy.name}
                              className="size-6 text-[10px]"
                            />
                            {details.receivedBy.name}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3 pr-4 text-right whitespace-nowrap tabular-nums">
                        {tg("linesUnits", {
                          lines: part.lines.length,
                          units: part.units.toNumber(),
                        })}
                      </td>
                      <td className="py-3 pr-4">
                        {bills.length > 0 ? (
                          <DocLinks docs={bills} />
                        ) : (
                          <Badge>{tg("notBilled")}</Badge>
                        )}
                      </td>
                      <td className="py-3 pr-5 text-right tabular-nums">
                        <span className="font-semibold text-zinc-900 dark:text-white">
                          {format.number(part.amount.toNumber())}
                        </span>
                        {others.length > 0 && (
                          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                            {tg("ofReceiptTotal", {
                              total: formatMoney(gr.amount, VENDOR.currency),
                            })}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* What has arrived per order line, across all receipts. */}
      <Card
        className="mt-4"
        title={tg("perLine")}
        subtitle={tg("perLineHint")}
        bodyClassName="px-5 pb-5"
      >
        <ul className="divide-y divide-dashed divide-zinc-300 dark:divide-white/15">
          {lines.map(({ line, ordered: qty, received: got, outstanding }) => (
            <li
              key={line.item}
              className="grid items-center gap-x-6 gap-y-2 py-3 text-[13px] first:pt-0 last:pb-0 md:grid-cols-[minmax(0,1fr)_16rem_8rem]"
            >
              <div className="min-w-0">
                <p className="font-medium text-zinc-900 dark:text-white">{line.description}</p>
                <p className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                  {line.item}
                </p>
              </div>
              <div>
                <ProgressBar value={ratio(got, qty)} label={line.description} />
                <p className="mt-1 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                  {tg("receivedOf", {
                    received: number(got),
                    ordered: number(qty),
                    unit: line.unit ?? "",
                  })}
                </p>
              </div>
              <p
                className={clsx(
                  "text-right tabular-nums md:text-right",
                  outstanding.isZero()
                    ? "text-accent-700 dark:text-accent-400"
                    : "font-medium text-zinc-900 dark:text-white",
                )}
              >
                {outstanding.isZero()
                  ? tg("complete")
                  : tg("toCome", { count: outstanding.toNumber(), unit: line.unit ?? "" })}
              </p>
            </li>
          ))}
        </ul>
      </Card>
    </PageContainer>
  );
}
