// The dashboard's figures, all worked out from the sample documents (sales and purchasing), so the
// dashboard always agrees with the document pages. One hook, so real aggregation can replace it.

import Decimal from "decimal.js";
import { pendingForMe } from "./approvals-data";
import { cashFlowByMonth } from "./cash-movements-data";
import {
  DOCS,
  type Doc,
  docHref,
  POSTED_DOCS,
  VENDOR,
  PO_PATH,
  GR_PATH,
  BILL_PATH,
  VENDORS_PATH,
} from "./dummy-data";
import { type StockState, stockFigures } from "./item-stock";
import { ITEM_BY_SKU } from "./items-data";
import { customerFigures, daysBetween } from "./sales/customer-figures";
import {
  CUSTOMER_BY_CODE,
  CUSTOMERS,
  docsOfStage,
  postedOfStage,
  listHref,
  openOn,
  orderProgress,
  SALES_DOCS,
  type SalesDoc,
  salesHref,
  statusOf,
  subtotalOf,
  sum,
  TODAY,
  totalOf,
} from "./sales/sales-data";
import { OTHER_VENDOR_BILLS, VENDOR_BY_CODE } from "./vendor-records-data";

export { TODAY };

const AHEAD_DAYS = 14;
const THIS_MONTH = TODAY.slice(0, 7);
const LAST_MONTH = (() => {
  const [y, m] = TODAY.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
})();

const fact = (doc: Doc, key: string) => doc.facts.find((f) => f.key === key);
const money = (doc: Doc, key: string) => new Decimal(fact(doc, key)?.money ?? "0");

// ---- Receivables and payables ----

type Open = { id: string; href?: string; party: string; due: string; open: Decimal };

const receivables: Open[] = postedOfStage("invoice")
  .map((doc) => ({
    id: doc.id,
    href: salesHref(doc),
    party: CUSTOMER_BY_CODE.get(doc.customer)?.name ?? doc.customer,
    due: doc.due ?? doc.date,
    open: openOn(doc),
  }))
  .filter((row) => row.open.greaterThan(0));

const payables: Open[] = [
  ...DOCS.filter((doc) => doc.stage === "bill").map((doc) => ({
    id: doc.id,
    href: docHref(doc),
    party: VENDOR.name,
    due: doc.second ?? doc.date,
    open: money(doc, "openBalance"),
  })),
  ...OTHER_VENDOR_BILLS.map((bill) => ({
    id: bill.id,
    href: `${BILL_PATH}/${bill.id}`,
    party: VENDOR_BY_CODE.get(bill.vendor)!.name,
    due: bill.due,
    open: new Decimal(bill.open),
  })),
].filter((row) => row.open.greaterThan(0));

export const AGE_BUCKETS = ["current", "d1_30", "d31_60", "d61_90", "d90"] as const;
export type AgeBucket = (typeof AGE_BUCKETS)[number];

function bucketOf(due: string): AgeBucket {
  const late = daysBetween(due, TODAY);
  if (late <= 0) return "current";
  if (late <= 30) return "d1_30";
  if (late <= 60) return "d31_60";
  if (late <= 90) return "d61_90";
  return "d90";
}

function aging(rows: Open[]) {
  return AGE_BUCKETS.map((bucket) => ({
    bucket,
    value: sum(rows.filter((row) => bucketOf(row.due) === bucket).map((row) => row.open)),
  }));
}

function balance(rows: Open[]) {
  const late = rows.filter((row) => row.due < TODAY);
  return {
    total: sum(rows.map((row) => row.open)),
    overdue: sum(late.map((row) => row.open)),
    count: rows.length,
    overdueCount: late.length,
    aging: aging(rows),
  };
}

// ---- What needs doing ----

export type TaskKey =
  | "approve"
  | "confirmOrders"
  | "deliverOrders"
  | "invoiceDeliveries"
  | "chaseInvoices"
  | "receiveOrders"
  | "billReceipts"
  | "payOverdueBills";

export type Task = {
  key: TaskKey;
  side: "sales" | "purchasing" | "approvals";
  count: number;
  amount: Decimal;
  href: string;
  urgent?: boolean;
};

const orders = docsOfStage("order");
const isOpenOrder = (doc: SalesDoc) => !["draft", "completed"].includes(statusOf(doc).key);
const toDeliverOf = (doc: SalesDoc) =>
  subtotalOf(doc)
    .times(1 - orderProgress(doc).delivered)
    .toDecimalPlaces(0);

function tasks(): Task[] {
  const drafts = orders.filter((doc) => doc.draft);
  const undelivered = orders.filter((doc) => isOpenOrder(doc) && orderProgress(doc).delivered < 1);
  const uninvoiced = docsOfStage("delivery").filter((doc) => statusOf(doc).key === "toInvoice");
  const lateInvoices = receivables.filter((row) => row.due < TODAY);
  const purchaseOrders = POSTED_DOCS.filter(
    (doc) => doc.stage === "purchaseOrder" && doc.status !== "draft",
  );
  const unreceived = purchaseOrders.filter((doc) => fact(doc, "received")?.text !== "100%");
  const unbilled = POSTED_DOCS.filter(
    (doc) => doc.stage === "goodsReceipt" && doc.status !== "billed",
  );
  const lateBills = payables.filter((row) => row.due < TODAY);
  const one = (rows: { href?: string }[], fallback: string) =>
    rows.length === 1 && rows[0].href ? rows[0].href : fallback;

  const approvals = pendingForMe();
  const all: Task[] = [
    {
      key: "approve",
      side: "approvals",
      count: approvals.count,
      amount: approvals.amount,
      href: approvals.href,
      urgent: true,
    },
    {
      key: "chaseInvoices",
      side: "sales",
      count: lateInvoices.length,
      amount: sum(lateInvoices.map((row) => row.open)),
      href: one(lateInvoices, listHref("invoice")),
      urgent: true,
    },
    {
      key: "payOverdueBills",
      side: "purchasing",
      count: lateBills.length,
      amount: sum(lateBills.map((row) => row.open)),
      href: one(lateBills, `${VENDORS_PATH}?filter=overdue`),
      urgent: true,
    },
    {
      key: "confirmOrders",
      side: "sales",
      count: drafts.length,
      amount: sum(drafts.map(totalOf)),
      href: one(
        drafts.map((doc) => ({ href: salesHref(doc) })),
        listHref("order"),
      ),
    },
    {
      key: "deliverOrders",
      side: "sales",
      count: undelivered.length,
      amount: sum(undelivered.map(toDeliverOf)),
      href: listHref("order"),
    },
    {
      key: "invoiceDeliveries",
      side: "sales",
      count: uninvoiced.length,
      amount: sum(uninvoiced.map(subtotalOf)),
      href: one(
        uninvoiced.map((doc) => ({ href: salesHref(doc) })),
        listHref("delivery"),
      ),
    },
    {
      key: "receiveOrders",
      side: "purchasing",
      count: unreceived.length,
      amount: sum(unreceived.map((doc) => money(doc, "openBalance"))),
      href: one(
        unreceived.map((doc) => ({ href: docHref(doc) })),
        `${PO_PATH}`,
      ),
    },
    {
      key: "billReceipts",
      side: "purchasing",
      count: unbilled.length,
      amount: sum(unbilled.map((doc) => new Decimal(doc.amount))),
      href: one(
        unbilled.map((doc) => ({ href: docHref(doc) })),
        `${GR_PATH}`,
      ),
    },
  ];
  return all.filter((task) => task.count > 0);
}

// ---- The next two weeks ----

export type AgendaKind = "invoiceDue" | "billDue" | "deliveryDue" | "receiptDue";
export type AgendaEvent = {
  day: string;
  kind: AgendaKind;
  id: string;
  href?: string;
  party: string;
  amount: Decimal;
  /** Money in (+), money out (−) or goods. */
  flow: "in" | "out" | "goods";
};

function agenda(): { late: AgendaEvent[]; ahead: AgendaEvent[] } {
  const until = new Date(Date.parse(`${TODAY}T00:00:00Z`) + AHEAD_DAYS * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const events: AgendaEvent[] = [
    ...receivables.map((row) => ({
      day: row.due,
      kind: "invoiceDue" as const,
      id: row.id,
      href: row.href,
      party: row.party,
      amount: row.open,
      flow: "in" as const,
    })),
    ...payables.map((row) => ({
      day: row.due,
      kind: "billDue" as const,
      id: row.id,
      href: row.href,
      party: row.party,
      amount: row.open,
      flow: "out" as const,
    })),
    ...orders
      .filter((doc) => isOpenOrder(doc) && orderProgress(doc).delivered < 1 && doc.due)
      .map((doc) => ({
        day: doc.due!,
        kind: "deliveryDue" as const,
        id: doc.id,
        href: salesHref(doc),
        party: CUSTOMER_BY_CODE.get(doc.customer)?.name ?? doc.customer,
        amount: toDeliverOf(doc),
        flow: "goods" as const,
      })),
    ...DOCS.filter(
      (doc) =>
        doc.stage === "purchaseOrder" &&
        doc.status !== "draft" &&
        fact(doc, "received")?.text !== "100%" &&
        doc.second,
    ).map((doc) => ({
      day: doc.second!,
      kind: "receiptDue" as const,
      id: doc.id,
      href: docHref(doc),
      party: VENDOR.name,
      amount: new Decimal(doc.amount),
      flow: "goods" as const,
    })),
  ].sort((a, b) => a.day.localeCompare(b.day));
  return {
    late: events.filter((event) => event.day < TODAY),
    ahead: events.filter((event) => event.day >= TODAY && event.day <= until),
  };
}

// ---- Money in and out per month ----

/** Customer receipts and vendor payments through our accounts (`cash-movements-data.ts`). */
const cashByMonth = cashFlowByMonth;

// ---- Sales: this month, pipeline, customers, items ----

const confirmed = orders.filter((doc) => !doc.draft);
const bookedIn = (month: string) => confirmed.filter((doc) => doc.date.startsWith(month));

function pipeline() {
  const progress = confirmed.map((doc) => ({ total: totalOf(doc), p: orderProgress(doc) }));
  const part = (pick: (p: ReturnType<typeof orderProgress>) => number) =>
    progress.reduce((total, row) => total.plus(row.total.times(pick(row.p))), new Decimal(0));
  return {
    ordered: sum(progress.map((row) => row.total)),
    delivered: part((p) => p.delivered),
    invoiced: part((p) => p.invoiced),
    paid: sum(progress.map((row) => row.p.paid)),
  };
}

function topCustomers() {
  return CUSTOMERS.filter((c) => c.status === "active")
    .map((customer) => {
      const figures = customerFigures(customer);
      return {
        customer,
        ordered: figures.ordered,
        outstanding: figures.outstanding,
        overdue: figures.overdue,
      };
    })
    .filter((row) => row.ordered.greaterThan(0))
    .sort((a, b) => b.ordered.comparedTo(a.ordered));
}

function topItems() {
  const bySku = new Map<string, Decimal>();
  for (const doc of confirmed)
    for (const line of doc.lines)
      bySku.set(
        line.item,
        (bySku.get(line.item) ?? new Decimal(0)).plus(new Decimal(line.qty).times(line.price)),
      );
  return [...bySku.entries()]
    .map(([sku, value]) => ({ sku, name: ITEM_BY_SKU.get(sku)?.name ?? sku, value }))
    .sort((a, b) => b.value.comparedTo(a.value))
    .slice(0, 5);
}

// ---- Stock against open orders ----

export type { StockState };

/** The ordered items, the ones with least to spare first. Figures as on the item pages. */
function stock() {
  const skus = [...new Set(confirmed.flatMap((doc) => doc.lines.map((line) => line.item)))];
  return skus
    .flatMap((sku) => {
      const item = ITEM_BY_SKU.get(sku);
      if (!item) return [];
      const { onHand, reserved, available, state = "ok" } = stockFigures(item);
      return [
        {
          sku,
          name: item.name,
          unit: item.unit,
          inStock: onHand,
          reserved,
          available,
          reorderPoint: new Decimal(item.reorderPoint || "0"),
          state,
        },
      ];
    })
    .sort((a, b) => a.available.comparedTo(b.available));
}

// ---- Latest documents, both sides ----

export type RecentKind =
  | "salesOrder"
  | "delivery"
  | "invoice"
  | "receipt"
  | "purchaseOrder"
  | "goodsReceipt"
  | "bill"
  | "payment";

const SALES_KIND: Record<SalesDoc["stage"], RecentKind | undefined> = {
  quotation: undefined,
  order: "salesOrder",
  delivery: "delivery",
  invoice: "invoice",
  payment: "receipt",
};
const PURCHASE_KIND: Record<Doc["stage"], RecentKind | undefined> = {
  quotation: undefined,
  purchaseOrder: "purchaseOrder",
  goodsReceipt: "goodsReceipt",
  bill: "bill",
  payment: "payment",
};

function recent() {
  const rows = [
    ...SALES_DOCS.flatMap((doc) => {
      const kind = SALES_KIND[doc.stage];
      if (!kind) return [];
      return [
        {
          id: doc.id,
          kind,
          date: doc.date,
          href: salesHref(doc),
          party: CUSTOMER_BY_CODE.get(doc.customer)?.name ?? doc.customer,
          amount: doc.stage === "delivery" ? subtotalOf(doc) : totalOf(doc),
          side: "sales" as const,
        },
      ];
    }),
    ...DOCS.flatMap((doc) => {
      const kind = PURCHASE_KIND[doc.stage];
      if (!kind) return [];
      return [
        {
          id: doc.id,
          kind,
          date: doc.date,
          href: docHref(doc),
          party: VENDOR.name,
          amount: new Decimal(doc.amount),
          side: "purchasing" as const,
        },
      ];
    }),
  ];
  return rows.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 8);
}

// ---- All of it ----

function dashboard() {
  const ar = balance(receivables);
  const ap = balance(payables);
  const booked = bookedIn(THIS_MONTH);
  const bookedLast = bookedIn(LAST_MONTH);
  const collected = postedOfStage("payment").filter((doc) => doc.date.startsWith(THIS_MONTH));
  const paidOut = POSTED_DOCS.filter(
    (doc) => doc.stage === "payment" && doc.date.startsWith(THIS_MONTH),
  );
  return {
    today: TODAY,
    aheadDays: AHEAD_DAYS,
    ar,
    ap,
    net: ar.total.minus(ap.total),
    booked: {
      count: booked.length,
      value: sum(booked.map(totalOf)),
      lastValue: sum(bookedLast.map(totalOf)),
    },
    collected: sum(collected.map(totalOf)),
    paidOut: sum(paidOut.map((doc) => new Decimal(doc.amount))),
    tasks: tasks(),
    agenda: agenda(),
    cash: cashByMonth(),
    pipeline: pipeline(),
    customers: topCustomers(),
    items: topItems(),
    stock: stock(),
    recent: recent(),
  };
}

export type Dashboard = ReturnType<typeof dashboard>;

const DASHBOARD = dashboard();

/** The dashboard's figures. Sample data today; swap the body for real aggregation later. */
export function useDashboard(): Dashboard {
  return DASHBOARD;
}
