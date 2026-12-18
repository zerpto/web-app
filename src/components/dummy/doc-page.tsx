"use client";

// Shared by the dummy document pages: helpers on the sample data (what a document is linked to,
// what has been received, billed and paid) and the link to a document. The page parts themselves
// are the document kit in `@zerpto/ui` (`DocumentPage`, `DocCard`, `lineTable`, …).

import { DocumentDuplicateIcon, XCircleIcon } from "@heroicons/react/20/solid";
import type { RowMenuItem } from "@zerpto/ui";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  BY_ID,
  POSTED_DOCS,
  type Doc,
  type Line,
  STAGES,
  type Stage,
  billsOf,
  docHref,
  paymentsOf,
  relatedTo,
} from "./dummy-data";
import { TextLink } from "@/components/ui/text-link";

/** The documents linked to `doc`, by stage; its own stage holds only itself. */
export function byStageOf(doc: Doc) {
  const related = relatedTo(doc);
  return Object.fromEntries(
    STAGES.map((stage) => [
      stage,
      stage === doc.stage
        ? [doc]
        : POSTED_DOCS.filter((other) => other.stage === stage && related.has(other.id)),
    ]),
  ) as Record<Stage, Doc[]>;
}

export const money0 = (doc: Doc, key: string) =>
  new Decimal(doc.facts.find((fact) => fact.key === key)?.money ?? "0");

/**
 * Quantity of `item` across the given documents' lines that belong to purchase order `po`. A
 * receipt or bill can cover several orders, and two orders can buy the same item, so lines are
 * matched by order as well as by item.
 */
export const qtyIn = (docs: Doc[], item: string, po: string) =>
  docs
    .flatMap((doc) => doc.lines)
    .filter((line) => line.item === item && line.po === po)
    .reduce((sum, line) => sum.plus(line.qty ?? "0"), new Decimal(0));

/** The part of a receipt (or bill) that belongs to purchase order `po`: its lines, value and units. */
export function partFor(doc: Doc, po: string) {
  const lines = doc.lines.filter((line) => line.po === po);
  return {
    lines,
    amount: lines.reduce((sum, line) => sum.plus(line.amount), new Decimal(0)),
    units: lines.reduce((sum, line) => sum.plus(line.qty ?? "0"), new Decimal(0)),
  };
}

/** What the payments allocated to a bill add up to. */
export const paidOn = (bill: Doc) =>
  paymentsOf(bill).reduce((sum, { amount }) => sum.plus(amount), new Decimal(0));

/**
 * What has been paid towards a purchase order. Payments settle bills, not items, so a bill that
 * covers several orders passes its payments on in proportion to each order's share of its lines
 * (charges without an order, such as freight, belong to none).
 */
export function paidForOrder(po: Doc, bills: Doc[]) {
  return bills
    .reduce((sum, bill) => {
      const subtotal = bill.lines.reduce((s, line) => s.plus(line.amount), new Decimal(0));
      const share = bill.lines
        .filter((line) => line.po === po.id)
        .reduce((s, line) => s.plus(line.amount), new Decimal(0));
      return subtotal.isZero() ? sum : sum.plus(paidOn(bill).times(share).dividedBy(subtotal));
    }, new Decimal(0))
    .toDecimalPlaces(0);
}

/** The value of the order covered by `done` quantities per line, capped at each line's quantity. */
function coveredValue(lines: Line[], done: (line: Line) => Decimal) {
  return lines.reduce(
    (sum, line) => sum.plus(Decimal.min(done(line), line.qty ?? "0").times(line.price ?? "0")),
    new Decimal(0),
  );
}

export type NextStep = "receiveGoods" | "createBill" | "recordPayment" | null;
export type PaymentState = "paid" | "partlyPaid" | "unpaid";

export const PAYMENT_TONE = { paid: "success", partlyPaid: "brand", unpaid: "neutral" } as const;

/**
 * Where a purchase order stands, by value: received and billed (before tax), paid (of the total),
 * with the unpaid bill due first and the next step to take.
 */
export function orderProgress(po: Doc, byStage: Record<Stage, Doc[]> = byStageOf(po)) {
  const subtotal = coveredValue(po.lines, (line) => new Decimal(line.qty ?? "0"));
  const received = coveredValue(po.lines, (line) => qtyIn(byStage.goodsReceipt, line.item, po.id));
  const billed = coveredValue(po.lines, (line) => qtyIn(byStage.bill, line.item, po.id));
  const total = money0(po, "total");
  const paid = paidForOrder(po, byStage.bill);
  const open = total.minus(paid);
  const progress = {
    received: ratio(received, subtotal),
    billed: ratio(billed, subtotal),
    paid: ratio(paid, total),
  };
  const nextBill = byStage.bill
    .filter((bill) => bill.state !== "done")
    .sort((a, b) => (a.second ?? "").localeCompare(b.second ?? ""))[0];
  const payment: PaymentState =
    progress.paid >= 1 ? "paid" : progress.paid > 0 ? "partlyPaid" : "unpaid";
  const step: NextStep =
    po.status === "draft"
      ? null
      : progress.received < 1
        ? "receiveGoods"
        : progress.billed < 1
          ? "createBill"
          : open.greaterThan(0)
            ? "recordPayment"
            : null;
  return {
    total,
    paid,
    open,
    progress,
    nextBill,
    overdue: nextBill?.status === "overdue",
    payment,
    step,
  };
}

export type BilledState = "billed" | "partiallyBilled" | "notBilled";

/**
 * How far a receipt has been billed: its bills, the value of its lines they cover (at the
 * receipt's prices, so it compares with the receipt's value) and whether that is all of it.
 */
export function billingOf(gr: Doc) {
  const bills = billsOf(gr);
  const billLines = bills.flatMap((bill) => bill.lines).filter((line) => line.gr === gr.id);
  let covered = new Decimal(0);
  let complete = true;
  for (const line of gr.lines) {
    const qty = new Decimal(line.qty ?? "0");
    const billed = billLines
      .filter((l) => l.item === line.item && l.po === line.po)
      .reduce((sum, l) => sum.plus(l.qty ?? "0"), new Decimal(0));
    covered = covered.plus(Decimal.min(billed, qty).times(line.price ?? "0"));
    if (billed.lessThan(qty)) complete = false;
  }
  const state: BilledState =
    bills.length === 0 ? "notBilled" : complete ? "billed" : "partiallyBilled";
  return { bills, covered, state };
}

/** The purchase orders a receipt (or bill) covers, in the order it lists them. */
export const ordersOf = (doc: Doc) =>
  doc.from.map((id) => BY_ID.get(id)).filter((d): d is Doc => d?.stage === "purchaseOrder");

export const ratio = (part: Decimal, whole: Decimal) =>
  whole.isZero() ? 0 : part.dividedBy(whole).toNumber();

type IconType = React.ComponentType<React.SVGProps<SVGSVGElement>>;

/** The "…" menu of every document: duplicate, and cancel (or void) it. Inert in the dummy. */
export function useDocMenu(cancelLabel: string): RowMenuItem[] {
  const t = useTranslations("dummy.po.actions");
  return [
    { label: t("duplicate"), icon: DocumentDuplicateIcon, onClick: () => {} },
    { label: cancelLabel, icon: XCircleIcon, onClick: () => {}, tone: "danger" },
  ];
}

/** The next step as the page's one primary button: a link with `href`, else inert in the dummy. */
export function PrimaryAction({
  icon: Icon,
  label,
  href,
}: {
  icon: IconType;
  label: string;
  href?: string;
}) {
  if (href)
    return (
      <TextLink href={href} variant="primary">
        <Icon aria-hidden="true" className="size-4" />
        {label}
      </TextLink>
    );
  return (
    <Button>
      <Icon aria-hidden="true" className="size-4" />
      {label}
    </Button>
  );
}

/**
 * A document's number, linking to its page; plain text for a kind with no page yet (quotations).
 * `query` is added to the link, such as `?order=…` to keep the order in a receipt's breadcrumbs.
 */
export function DocLink({
  doc,
  query = "",
  className,
  children,
}: {
  doc: Doc;
  query?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const href = docHref(doc);
  if (!href) return <span className={className}>{children ?? doc.id}</span>;
  return (
    <TextLink href={`${href}${query}`} className={className}>
      {children ?? doc.id}
    </TextLink>
  );
}
