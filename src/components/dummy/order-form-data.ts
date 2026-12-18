// Sample data and figures behind the dummy order forms: choices, tax, approval, credit, stock and
// last prices, all worked out from the same sample documents the other pages show. No API.

import Decimal from "decimal.js";
import { ME, DIRECTOR } from "./approvals-data";
import { DOCS } from "./dummy-data";
import { stockFigures } from "./item-stock";
import { ITEM_BY_SKU } from "./items-data";
import { isAmount, type OrderLine } from "./order-schema";
import {
  docsOfStage,
  postedOfStage,
  openOn,
  orderProgress,
  sum,
  totalOf,
  type SalesDoc,
} from "./sales/sales-data";

export const CURRENCIES = ["IDR", "USD", "SGD"];
/** The workspace's own currency: item prices, credit limits and approval limits are in it. */
export const BASE_CURRENCY = "IDR";
/** Vendors that sell in another currency. */
export const VENDOR_CURRENCY: Record<string, string> = { "VND-0046": "USD" };

export const PAYMENT_TERMS = ["Net 7", "Net 14", "Net 30", "Net 45", "Net 60"];
export const DELIVERY_TERMS = ["DAP Cikarang", "FOB Jakarta", "EXW Jakarta", "CIF Tanjung Priok"];

/** A purchase order above the first limit needs approval; above the second, a second one. */
export const APPROVAL = {
  limit: "25000000",
  secondLimit: "100000000",
  first: ME.name,
  second: DIRECTOR.name,
};

export const DEFAULT_TAX = "ppn-11";
const TAX_RATE_OF: Record<string, string> = { "ppn-11": "0.11", "ppn-12": "0.12", exempt: "0" };

export const blankLine: OrderLine = {
  item: "",
  description: "",
  qty: "",
  unit: "",
  price: "",
  tax: DEFAULT_TAX,
};

/** A typed number, or 0 while it is empty or half typed. */
const dec = (value: string) => new Decimal(isAmount(value.trim()) ? value.trim() : 0);
export const lineAmount = (line: Pick<OrderLine, "qty" | "price">) =>
  dec(line.qty).times(dec(line.price));

/** Subtotal, each tax rate's tax (rounded as the currency is) and the total. */
export function totalsOf(lines: OrderLine[], currency: string) {
  const places = currency === BASE_CURRENCY ? 0 : 2;
  const subtotal = sum(lines.map(lineAmount));
  const taxes = Object.entries(TAX_RATE_OF)
    .filter(([id, rate]) => rate !== "0" && lines.some((line) => line.tax === id))
    .map(([id, rate]) => ({
      id,
      amount: sum(lines.filter((line) => line.tax === id).map(lineAmount))
        .times(rate)
        .toDecimalPlaces(places),
    }));
  const total = subtotal.plus(sum(taxes.map((tax) => tax.amount)));
  return { subtotal, taxes, total };
}

/** What a customer would owe besides the order being written: open invoices and uninvoiced orders. */
export function creditUsed(customer: string, except?: string) {
  const open = sum(
    postedOfStage("invoice")
      .filter((d) => d.customer === customer)
      .map(openOn),
  );
  const uninvoiced = sum(
    docsOfStage("order")
      .filter((d) => d.customer === customer && !d.draft && d.id !== except)
      .map((d) =>
        totalOf(d)
          .times(Decimal.max(new Decimal(1).minus(orderProgress(d).invoiced), 0))
          .toDecimalPlaces(0),
      ),
  );
  return open.plus(uninvoiced);
}

/** Stock on hand of a stocked item (`item-stock.ts`, as the item pages show it). */
export function stockOf(sku: string) {
  const item = ITEM_BY_SKU.get(sku);
  return item?.isStocked ? stockFigures(item).onHand : undefined;
}

export type LastPrice = { price: string; doc: string };

/** The price on the latest purchase order for an item. */
export function lastBought(sku: string, except?: string): LastPrice | undefined {
  const found = DOCS.filter(
    (d) => d.stage === "purchaseOrder" && d.status !== "draft" && d.id !== except,
  )
    .sort((a, b) => b.date.localeCompare(a.date))
    .flatMap((d) => d.lines.map((line) => ({ ...line, doc: d.id })))
    .find((line) => line.item === sku && line.price);
  return found && { price: found.price!, doc: found.doc };
}

/** The price this customer last paid for an item, else what anyone last did. */
export function lastSold(sku: string, customer: string, except?: string): LastPrice | undefined {
  const orders = docsOfStage("order").filter((d) => !d.draft && d.id !== except);
  const of = (docs: SalesDoc[]) =>
    docs
      .flatMap((d) => d.lines.map((line) => ({ ...line, doc: d.id })))
      .find((line) => line.item === sku);
  const found = of(orders.filter((d) => d.customer === customer)) ?? of(orders);
  return found && { price: found.price, doc: found.doc };
}
