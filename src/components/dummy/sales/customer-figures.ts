// What the sample documents say about one customer: owed, overdue, orders and payment habits.

import {
  type Customer,
  type SalesStage,
  TODAY,
  docsOfStage,
  openOn,
  orderProgress,
  statusOf,
  subtotalOf,
  sum,
  totalOf,
} from "./sales-data";

const DAY_MS = 86_400_000;
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);

export const customerDocs = (code: string, stage: SalesStage) =>
  docsOfStage(stage).filter((doc) => doc.customer === code);

export function customerFigures(customer: Customer) {
  const invoices = customerDocs(customer.code, "invoice").filter((doc) => !doc.draft);
  const unpaid = invoices.filter((doc) => openOn(doc).greaterThan(0));
  const late = unpaid.filter((doc) => statusOf(doc).key === "overdue");
  const outstanding = sum(unpaid.map(openOn));
  const overdue = sum(late.map(openOn));
  const oldest = late
    .map((invoice) => ({ invoice, days: daysBetween(invoice.due ?? invoice.date, TODAY) }))
    .sort((a, b) => b.days - a.days)[0];

  const orders = customerDocs(customer.code, "order");
  const open = orders.filter((doc) => !["draft", "completed"].includes(statusOf(doc).key));
  const toDeliver = sum(
    open.map((doc) =>
      subtotalOf(doc)
        .times(1 - orderProgress(doc).delivered)
        .toDecimalPlaces(0),
    ),
  );

  // Days from an invoice's date to each payment against it, averaged.
  const payDays = customerDocs(customer.code, "payment")
    .filter((doc) => !doc.draft)
    .flatMap((payment) =>
      (payment.allocations ?? []).flatMap((a) => {
        const invoice = invoices.find((doc) => doc.id === a.invoice);
        return invoice ? [daysBetween(invoice.date, payment.date)] : [];
      }),
    );

  const limit = Number(customer.creditLimit);
  return {
    unpaid,
    outstanding,
    overdue,
    oldest,
    orders,
    openOrders: open,
    toDeliver,
    ordered: sum(orders.filter((doc) => !doc.draft).map(totalOf)),
    lastOrder: orders[0]?.date,
    creditUsed: limit > 0 ? outstanding.dividedBy(limit).toNumber() : 0,
    avgPayDays: payDays.length
      ? Math.round(payDays.reduce((a, b) => a + b, 0) / payDays.length)
      : undefined,
  };
}

/** January to October, in millions of rupiah: made up, scaled per customer. */
const HISTORY: [invoiced: number, received: number][] = [
  [42, 38],
  [55, 42],
  [48, 55],
  [31, 48],
  [63, 31],
  [57, 63],
  [45, 57],
  [71, 45],
  [52, 71],
  [60, 52],
];
const SCALE: Record<string, number> = {
  "CUS-0107": 1,
  "CUS-0108": 0.3,
  "CUS-0110": 1.8,
  "CUS-0111": 0.15,
};

/** Invoiced and received per month this year; November and December come from the documents. */
export function monthlyOf(code: string) {
  const year = TODAY.slice(0, 4);
  const scale = SCALE[code] ?? 0;
  const inMonth = (stage: "invoice" | "payment", month: string) =>
    sum(
      customerDocs(code, stage)
        .filter((doc) => doc.date.startsWith(month))
        .map(totalOf),
    ).toNumber();
  return Array.from({ length: 12 }, (_, i) => {
    const month = `${year}-${String(i + 1).padStart(2, "0")}`;
    const past = HISTORY[i];
    return past
      ? { month, invoiced: past[0] * scale * 1e6, received: past[1] * scale * 1e6 }
      : { month, invoiced: inMonth("invoice", month), received: inMonth("payment", month) };
  });
}
