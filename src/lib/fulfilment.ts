import type { Delivery, GoodsReceipt } from "@zerpto/sdk";
export type { GoodsReceipt, Delivery } from "@zerpto/sdk";
import { postDelivery, postGoodsReceipt } from "@/lib/api/operations-api";
import type { ActionResult } from "@/lib/api/result";
import type { DocKind } from "@/lib/finance";
import type { OrderKind } from "@/lib/orders";

export type FulfilmentDoc = GoodsReceipt | Delivery;
export type FulfilmentKind = "receipt" | "delivery";

/** Goods receipts (against purchase orders) and deliveries (against sales orders) mirror each other. */
export const FULFIL = {
  receipt: {
    path: "/v1/purchasing/receipts",
    href: "/purchases/receipts",
    orderKind: "purchase_order",
    orderParam: "purchaseOrderId",
    party: "ap",
    post: postGoodsReceipt,
    /** Order statuses that can still take a receipt / delivery. */
    openStatuses: ["approved", "partially_received"],
  },
  delivery: {
    path: "/v1/sales/deliveries",
    href: "/sales/deliveries",
    orderKind: "sales_order",
    orderParam: "salesOrderId",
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
  return "purchaseOrderId" in doc ? doc.purchaseOrderId : doc.salesOrderId;
}

export function fulfilDate(doc: FulfilmentDoc) {
  return "receivedDate" in doc ? doc.receivedDate : doc.deliveryDate;
}

export function fulfilLineRef(line: FulfilmentDoc["lines"][number]) {
  return "poLineId" in line ? line.poLineId : line.soLineId;
}
