import type { components } from "@/lib/api/schema";
import { postDelivery, postGoodsReceipt } from "@/lib/api/operations-api";
import type { ActionResult } from "@/lib/api/result";
import type { DocKind } from "@/lib/finance";
import type { OrderKind } from "@/lib/orders";

type S = components["schemas"];
export type GoodsReceipt = S["GoodsReceipt"];
export type Delivery = S["Delivery"];
export type FulfilmentDoc = GoodsReceipt | Delivery;
export type FulfilmentKind = "receipt" | "delivery";

/** Goods receipts (against purchase orders) and deliveries (against sales orders) mirror each other. */
export const FULFIL = {
  receipt: {
    path: "/v1/purchasing/receipts",
    href: "/purchases/receipts",
    orderKind: "purchase_order",
    orderParam: "purchase_order_id",
    party: "ap",
    post: postGoodsReceipt,
    /** Order statuses that can still take a receipt / delivery. */
    openStatuses: ["approved", "partially_received"],
  },
  delivery: {
    path: "/v1/sales/deliveries",
    href: "/sales/deliveries",
    orderKind: "sales_order",
    orderParam: "sales_order_id",
    party: "ar",
    post: postDelivery,
    openStatuses: ["confirmed", "partially_delivered"],
  },
} as const satisfies Record<
  FulfilmentKind,
  {
    path: string;
    href: string;
    orderKind: OrderKind;
    orderParam: string;
    party: DocKind;
    post: (id: string, key: string) => Promise<ActionResult<unknown>>;
    openStatuses: readonly string[];
  }
>;

export function fulfilOrderId(doc: FulfilmentDoc) {
  return "purchase_order_id" in doc ? doc.purchase_order_id : doc.sales_order_id;
}

export function fulfilDate(doc: FulfilmentDoc) {
  return "received_date" in doc ? doc.received_date : doc.delivery_date;
}

export function fulfilLineRef(line: FulfilmentDoc["lines"][number]) {
  return "po_line_id" in line ? line.po_line_id : line.so_line_id;
}
