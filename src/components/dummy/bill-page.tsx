"use client";

import { BanknotesIcon } from "@heroicons/react/20/solid";
import { CheckIcon, ExclamationTriangleIcon, MinusIcon } from "@heroicons/react/16/solid";
import clsx from "clsx";
import Decimal from "decimal.js";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { NotFoundView } from "@/components/app/not-found-view";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { Badge } from "@/components/ui/badge";
import { PageContainer } from "@/components/ui/page";
import { useFormatDay, useFormatMoney } from "@/lib/format";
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
  byStageOf,
  lineTable,
  money0,
  paidOn,
  ratio,
  useScrolledPast,
} from "./doc-page";
import {
  AUDIT_LOG,
  BILL_DETAILS,
  BY_ID,
  type BillDetails,
  DOCS,
  type Doc,
  type Line,
  MATCH_TOLERANCE,
  VENDOR,
  paymentsOf,
} from "./dummy-data";
import { FlowNav, STAGE_ICON } from "./flow-parts";
import { Card, Figure, Initials, VendorLine } from "./po-parts";

// ---------------------------------------------------------------------------------------------
// Three-way match: each bill line against its order line (price) and receipt line (quantity).
// ---------------------------------------------------------------------------------------------

type MatchStatus = "matched" | "withinTolerance" | "exceedsTolerance" | "notApplicable";

const WORST: MatchStatus[] = ["exceedsTolerance", "withinTolerance", "matched", "notApplicable"];

type LineMatch = {
  status: MatchStatus;
  /** The order's price, when the bill's differs. */
  poPrice?: Decimal;
  /** The bill's price against the order's, in percent. */
  priceDiff?: Decimal;
  /** All bills together bill more of the receipt line than arrived. */
  qtyOver?: boolean;
};

function matchLine(line: Line): LineMatch {
  if (!line.gr || !line.po) return { status: "notApplicable" };
  const poLine = BY_ID.get(line.po)?.lines.find((l) => l.item === line.item);
  const grLine = BY_ID.get(line.gr)?.lines.find((l) => l.item === line.item && l.po === line.po);
  if (!poLine || !grLine) return { status: "notApplicable" };

  const billed = DOCS.filter((doc) => doc.stage === "bill")
    .flatMap((doc) => doc.lines)
    .filter((l) => l.gr === line.gr && l.po === line.po && l.item === line.item)
    .reduce((sum, l) => sum.plus(l.qty ?? "0"), new Decimal(0));
  const qtyOver = billed.greaterThan(grLine.qty ?? "0");
  const poPrice = new Decimal(poLine.price ?? "0");
  const priceDiff = poPrice.isZero()
    ? new Decimal(0)
    : new Decimal(line.price ?? "0").minus(poPrice).dividedBy(poPrice).times(100);

  const status: MatchStatus =
    qtyOver || priceDiff.abs().greaterThan(MATCH_TOLERANCE.pricePercent)
      ? "exceedsTolerance"
      : priceDiff.isZero()
        ? "matched"
        : "withinTolerance";
  return { status, poPrice: priceDiff.isZero() ? undefined : poPrice, priceDiff, qtyOver };
}

/** The bill's match: per line, the worst of them, and the counts the header shows. */
function matchOf(bill: Doc) {
  const lines = bill.lines.map((line) => ({ line, match: matchLine(line) }));
  const matchable = lines.filter(({ match }) => match.status !== "notApplicable");
  const status =
    WORST.find((s) => lines.some(({ match }) => match.status === s)) ?? "notApplicable";
  return {
    lines,
    status,
    matchable: matchable.length,
    exact: matchable.filter(({ match }) => match.status === "matched").length,
    extra: lines.length - matchable.length,
  };
}

const MATCH_TONE = {
  matched: "success",
  withinTolerance: "brand",
  exceedsTolerance: "warning",
  notApplicable: "neutral",
} as const;

// ---------------------------------------------------------------------------------------------
// `/dummy/bill/[bill]`: one bill.
// ---------------------------------------------------------------------------------------------

export function BillPage({ id }: { id: string }) {
  const t = useTranslations("dummy.bill");
  const doc = BY_ID.get(id);
  const details = BILL_DETAILS[id];
  const valid = !!doc && doc.stage === "bill" && !!details;

  useBreadcrumbTrail(valid ? [{ label: t("crumb"), href: "/dummy" }, { label: id }] : null);
  if (!valid) return <NotFoundView />;
  return <BillView doc={doc} details={details} />;
}

/**
 * Same three tiers as the order and the receipt: the header (status, next step, money, flow),
 * the body (lines against their receipts and orders, payments, activity), and the side panel.
 */
function BillView({ doc, details }: { doc: Doc; details: BillDetails }) {
  const t = useTranslations("dummy");
  const tb = useTranslations("dummy.bill");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const [headerRef, headerGone] = useScrolledPast<HTMLDivElement>();
  const attachments = useDocAttachments(doc);
  const byStage = byStageOf(doc);
  const money = (value: Decimal) => formatMoney(value.toString(), VENDOR.currency);

  const total = money0(doc, "total");
  const paid = paidOn(doc);
  const due = total.minus(paid);
  const overdue = doc.status === "overdue";
  const match = matchOf(doc);

  const icon = STAGE_ICON.bill;
  const pills = (
    <>
      <Badge tone={doc.tone} dot>
        {t(`statuses.${doc.status}` as Parameters<typeof t>[0])}
      </Badge>
      {match.status !== "notApplicable" && (
        <Badge tone={MATCH_TONE[match.status]} dot>
          {tb(`matchStatus.${match.status}`)}
        </Badge>
      )}
    </>
  );
  const action = due.greaterThan(0) && (
    <PrimaryAction icon={BanknotesIcon} label={tb("recordPayment")} />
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
            kind={t("stages.bill")}
            title={doc.id}
            pills={pills}
            action={action}
            cancelLabel={tb("void")}
            vendor={<VendorLine />}
            figures={
              <>
                <Figure
                  size="lg"
                  label={tb("billTotal")}
                  value={money(total)}
                  note={tb("totalNote", {
                    subtotal: money(money0(doc, "subtotal")),
                    tax: money(money0(doc, "tax")),
                  })}
                />
                <Figure
                  size="lg"
                  label={tb("paidSoFar")}
                  value={money(paid)}
                  note={tb("percentOfTotal", { percent: Math.round(ratio(paid, total) * 100) })}
                  bars={[{ label: tb("paid"), value: ratio(paid, total) }]}
                />
                <Figure
                  size="lg"
                  label={tb("amountDue")}
                  value={money(due)}
                  tone={overdue ? "danger" : undefined}
                  note={
                    due.isZero()
                      ? tb("settled")
                      : overdue
                        ? tb("overdueSince", { date: formatDay(doc.second ?? doc.date) })
                        : tb("dueOn", {
                            date: formatDay(doc.second ?? doc.date),
                            relative: format.relativeTime(
                              new Date(`${doc.second ?? doc.date}T00:00:00`),
                              now,
                            ),
                          })
                  }
                />
                <Figure
                  size="lg"
                  label={tb("match")}
                  value={
                    <span
                      className={clsx(
                        match.status === "exceedsTolerance" &&
                          "text-danger-700 dark:text-danger-400",
                        match.status === "withinTolerance" && "text-brand-700 dark:text-brand-300",
                        match.status === "matched" && "text-accent-700 dark:text-accent-400",
                      )}
                    >
                      {tb(`matchStatus.${match.status}`)}
                    </span>
                  }
                  note={
                    match.extra > 0
                      ? tb("matchNoteExtra", {
                          exact: match.exact,
                          total: match.matchable,
                          extra: match.extra,
                        })
                      : tb("matchNote", { exact: match.exact, total: match.matchable })
                  }
                />
              </>
            }
            flow={<FlowNav anchor={doc} byStage={byStage} current="bill" compact />}
          />
        </div>

        <DocBody
          main={
            <>
              <BillLinesCard doc={doc} lines={match.lines} notes={details.notes} />
              <PaymentsCard doc={doc} />
              {attachments.card}
            </>
          }
          aside={<AboutBill doc={doc} details={details} />}
          after={<RecentActivityCard events={AUDIT_LOG[doc.id] ?? []} />}
        />
      </PageContainer>
      {attachments.preview}
    </>
  );
}

/** A line's match as one small chip: exact, the price difference, too much billed, or no receipt. */
function MatchChip({ match }: { match: LineMatch }) {
  const t = useTranslations("dummy.bill");
  const format = useFormatter();
  const Icon =
    match.status === "matched"
      ? CheckIcon
      : match.status === "notApplicable"
        ? MinusIcon
        : ExclamationTriangleIcon;
  const label =
    match.status === "matched"
      ? t("chip.matched")
      : match.status === "notApplicable"
        ? t("chip.noReceipt")
        : match.qtyOver
          ? t("chip.qtyOver")
          : t("chip.price", {
              diff: format.number((match.priceDiff ?? new Decimal(0)).toNumber() / 100, {
                style: "percent",
                maximumFractionDigits: 1,
                signDisplay: "exceptZero",
              }),
            });
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1 rounded-full px-2 text-xs leading-5 font-medium whitespace-nowrap ring-1 ring-inset",
        match.status === "matched" &&
          "bg-accent-50 text-accent-800 ring-accent-200 dark:bg-accent-500/15 dark:text-accent-200 dark:ring-accent-500/30",
        match.status === "withinTolerance" &&
          "bg-brand-50 text-brand-800 ring-brand-200 dark:bg-brand-500/15 dark:text-brand-200 dark:ring-brand-500/30",
        match.status === "exceedsTolerance" &&
          "bg-danger-50 text-danger-800 ring-danger-200 dark:bg-danger-500/15 dark:text-danger-200 dark:ring-danger-500/30",
        match.status === "notApplicable" &&
          "bg-zinc-50 text-zinc-600 ring-zinc-200 dark:bg-white/5 dark:text-zinc-300 dark:ring-white/10",
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {label}
    </span>
  );
}

/** A receipt or order number as a link, or a dash for a charge with none. */
function RefLink({ id }: { id?: string }) {
  const doc = id ? BY_ID.get(id) : undefined;
  if (!doc) return <span className="text-zinc-400">—</span>;
  return <DocLink doc={doc} className="font-mono whitespace-nowrap" />;
}

/**
 * The bill's lines, one row each, with the receipt and the order each one bills in their own
 * columns, and its match. Notes beside the totals; the totals end with what is still due.
 */
function BillLinesCard({
  doc,
  lines,
  notes,
}: {
  doc: Doc;
  lines: { line: Line; match: LineMatch }[];
  notes: string[];
}) {
  const t = useTranslations("dummy.bill");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const number = (value: Decimal | string) => format.number(new Decimal(value).toNumber());
  const money = (key: string) => formatMoney(money0(doc, key).toString(), VENDOR.currency);
  const receipts = new Set(lines.map(({ line }) => line.gr).filter(Boolean)).size;
  const orders = new Set(lines.map(({ line }) => line.po).filter(Boolean)).size;
  const { th, td } = lineTable;
  const keyOf = (line: Line) => `${line.gr ?? "-"}-${line.po ?? "-"}-${line.item}`;
  // Where the billed price differs from the order's, the order's price shows on hover.
  const priceTitle = (match: LineMatch) =>
    match.poPrice ? t("poPrice", { price: number(match.poPrice) }) : undefined;

  return (
    <Card
      title={t("lines")}
      subtitle={t("linesSubtitle", { lines: lines.length, receipts, orders })}
      bodyClassName={lineTable.body}
    >
      {/* Many columns: the table from a wider card, and the code stays beside the name. */}
      <div className={lineTable.wrap["4xl"]}>
        <table className={lineTable.table}>
          <thead>
            <tr>
              <th scope="col" className={clsx(th, lineTable.first)}>
                #
              </th>
              <LineItemHeads item={t("item")} />
              <th scope="col" className={clsx(th, "w-28")}>
                {t("receipt")}
              </th>
              <th scope="col" className={clsx(th, "w-28")}>
                {t("order")}
              </th>
              <th scope="col" className={clsx(th, "w-20 text-right")}>
                {t("qty")}
              </th>
              <th scope="col" className={clsx(th, "w-24 text-right")}>
                {t("unitPrice", { currency: VENDOR.currency })}
              </th>
              <th scope="col" className={clsx(th, "w-28")}>
                {t("matchCol")}
              </th>
              <th scope="col" className={clsx(th, lineTable.last, "w-28 text-right")}>
                {t("amount", { currency: VENDOR.currency })}
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.map(({ line, match }, i) => (
              <tr key={keyOf(line)} className={lineTable.row}>
                <td className={clsx(td, lineTable.first, "text-zinc-400 tabular-nums")}>{i + 1}</td>
                <LineItemCells line={line} codeColumn={false} />
                <td className={clsx(td, "truncate")}>
                  <RefLink id={line.gr} />
                </td>
                <td className={clsx(td, "truncate")}>
                  <RefLink id={line.po} />
                </td>
                <td className={clsx(td, "text-right whitespace-nowrap tabular-nums")}>
                  <span className="text-zinc-900 dark:text-white">{number(line.qty ?? "0")}</span>{" "}
                  <span className="text-zinc-500 dark:text-zinc-400">{line.unit}</span>
                </td>
                <td className={clsx(td, "text-right tabular-nums")} title={priceTitle(match)}>
                  {line.price ? number(line.price) : "—"}
                </td>
                <td className={td} title={priceTitle(match)}>
                  <MatchChip match={match} />
                </td>
                <td
                  className={clsx(
                    td,
                    lineTable.last,
                    "text-right font-medium text-zinc-900 tabular-nums dark:text-white",
                  )}
                >
                  {number(line.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className={lineTable.list["4xl"]}>
        {lines.map(({ line, match }, i) => (
          <li key={keyOf(line)} className={lineTable.item}>
            <div className="flex justify-between gap-3">
              <p className="min-w-0 truncate font-medium text-zinc-900 dark:text-white">
                <span className="mr-1.5 font-normal text-zinc-400 tabular-nums">{i + 1}</span>
                {line.description}
              </p>
              <p className="shrink-0 font-medium tabular-nums">{number(line.amount)}</p>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
              <span className="tabular-nums" title={priceTitle(match)}>
                {number(line.qty ?? "0")} {line.unit} × {line.price ? number(line.price) : "—"}
              </span>
              <RefLink id={line.gr} />
              <RefLink id={line.po} />
              <MatchChip match={match} />
            </div>
          </li>
        ))}
      </ul>

      <div className="grid gap-6 border-t border-zinc-200 px-5 py-4 md:grid-cols-[minmax(0,1fr)_18rem] dark:border-white/10">
        <div>
          <BandHeading>{t("notes")}</BandHeading>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-[13px] text-zinc-700 marker:text-zinc-400 dark:text-zinc-300">
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
        <dl className="text-sm tabular-nums">
          <div className="flex justify-between py-0.5">
            <dt className="text-zinc-500 dark:text-zinc-400">{t("subtotal")}</dt>
            <dd>{money("subtotal")}</dd>
          </div>
          <div className="flex justify-between py-0.5">
            <dt className="text-zinc-500 dark:text-zinc-400">{t("tax")}</dt>
            <dd>{money("tax")}</dd>
          </div>
          <div className="mt-2 flex justify-between border-t border-zinc-200 pt-2 font-semibold text-zinc-900 dark:border-white/10 dark:text-white">
            <dt>{t("total")}</dt>
            <dd>{money("total")}</dd>
          </div>
          <div className="flex justify-between py-0.5">
            <dt className="text-zinc-500 dark:text-zinc-400">{t("paid")}</dt>
            <dd>{formatMoney(paidOn(doc).negated().toString(), VENDOR.currency)}</dd>
          </div>
          <div className="mt-2 flex justify-between border-t border-zinc-200 pt-2 text-base font-semibold text-zinc-900 dark:border-white/10 dark:text-white">
            <dt>{t("amountDue")}</dt>
            <dd>
              {formatMoney(money0(doc, "total").minus(paidOn(doc)).toString(), VENDOR.currency)}
            </dd>
          </div>
        </dl>
      </div>
    </Card>
  );
}

/** The payments allocated to this bill, oldest first. */
function PaymentsCard({ doc }: { doc: Doc }) {
  const t = useTranslations("dummy.bill");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const payments = paymentsOf(doc).sort((a, b) => a.payment.date.localeCompare(b.payment.date));

  return (
    <Card
      title={t("payments")}
      subtitle={t("paymentCount", { count: payments.length })}
      bodyClassName={payments.length === 0 ? undefined : ""}
    >
      {payments.length === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">{t("noPayments")}</p>
      ) : (
        <ul className="divide-y divide-dashed divide-zinc-300 border-t border-zinc-200 dark:divide-white/15 dark:border-white/10">
          {payments.map(({ payment, amount }) => (
            <li
              key={payment.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-0.5 px-5 py-3 text-[13px] sm:grid-cols-[10rem_8rem_minmax(0,1fr)_auto]"
            >
              <DocLink
                doc={payment}
                className="font-mono font-semibold text-zinc-900 dark:text-white"
              />
              <span className="text-zinc-600 tabular-nums sm:order-none dark:text-zinc-300">
                {formatDay(payment.date)}
              </span>
              <span className="truncate text-zinc-500 dark:text-zinc-400">
                {payment.facts.find((fact) => fact.key === "method")?.text}
              </span>
              <span className="text-right font-semibold text-zinc-900 tabular-nums dark:text-white">
                {formatMoney(amount, VENDOR.currency)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Reference facts: the vendor's own invoice, dates and terms, where the lines came from. */
function AboutBill({ doc, details }: { doc: Doc; details: BillDetails }) {
  const t = useTranslations("dummy.bill");
  const formatDay = useFormatDay();
  const receipts = [...new Set(doc.lines.map((line) => line.gr))]
    .map((id) => (id ? BY_ID.get(id) : undefined))
    .filter((d): d is Doc => !!d);
  const orders = [...new Set(doc.lines.map((line) => line.po))]
    .map((id) => (id ? BY_ID.get(id) : undefined))
    .filter((d): d is Doc => !!d);
  const docRows = (docs: Doc[]) =>
    docs.map((d): [string, React.ReactNode] => [
      formatDay(d.date),
      <DocLink key={d.id} doc={d} className="font-mono" />,
    ]);

  return (
    <SidePanel title={t("about")}>
      <PanelSection title={t("vendorInvoice")}>
        <FactRows
          rows={[
            [
              t("invoiceNo"),
              <span key="no" className="font-mono">
                {details.vendorInvoice}
              </span>,
            ],
            [t("invoiceDate"), formatDay(details.vendorInvoiceDate)],
            [
              t("taxInvoice"),
              <span key="tax" className="font-mono">
                {details.taxInvoice}
              </span>,
            ],
          ]}
        />
      </PanelSection>
      <PanelSection title={t("dates")}>
        <FactRows
          rows={[
            [t("billDate"), formatDay(doc.date)],
            [t("dueDate"), doc.second ? formatDay(doc.second) : "—"],
            [t("paymentTerms"), details.paymentTerms],
          ]}
        />
      </PanelSection>
      {receipts.length > 0 && (
        <PanelSection title={t("fromReceipts", { count: receipts.length })}>
          <FactRows rows={docRows(receipts)} />
        </PanelSection>
      )}
      {orders.length > 0 && (
        <PanelSection title={t("fromOrders", { count: orders.length })}>
          <FactRows rows={docRows(orders)} />
        </PanelSection>
      )}
      <PanelSection title={t("enteredBy")}>
        <div className="flex items-center gap-3">
          <Initials name={details.enteredBy.name} className="size-8 text-[11px]" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-zinc-900 dark:text-white">
              {details.enteredBy.name}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{details.enteredBy.title}</p>
          </div>
        </div>
      </PanelSection>
    </SidePanel>
  );
}
