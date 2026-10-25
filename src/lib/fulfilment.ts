import type { Delivery, GoodsReceipt } from "@zerpto/sdk";
export type { GoodsReceipt, Delivery } from "@zerpto/sdk";
import { postDelivery, postGoodsReceipt } from "@/lib/api/operations-api";
import { useApiQuery } from "@/lib/api/query";
import type { ActionResult } from "@/lib/api/result";
import { sdk } from "@/lib/api/sdk";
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
    /** Filter key to narrow the order picker to one party's open orders. */
    orderPartyParam: "vendorId",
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
    orderPartyParam: "customerId",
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
    orderPartyParam: string;
    party: DocKind;
    post: (id: string, key: string) => Promise<ActionResult<unknown>>;
    openStatuses: readonly string[];
  }
>;

/** One goods receipt by id. Only receipts have a "get by id" call; deliveries don't (see `DeliveryDetail`). */
export function useGoodsReceipt(id: string | undefined, include?: string) {
  return useApiQuery(
    "/v1/purchasing/receipts/{id}",
    { id: id ?? "", include },
    (request) => sdk.goodsReceipts.getGoodsReceipt(request),
    { enabled: Boolean(id) },
  );
}

/**
 * The purchase order(s) / sales order a document is against. A receipt can now cover several
 * purchase orders at once; a delivery is still against exactly one sales order.
 */
export function fulfilOrderIds(doc: FulfilmentDoc) {
  return "purchaseOrderIds" in doc ? doc.purchaseOrderIds : [doc.salesOrderId];
}

export function fulfilDate(doc: FulfilmentDoc) {
  return "receivedDate" in doc ? doc.receivedDate : doc.deliveryDate;
}

export function fulfilLineRef(line: FulfilmentDoc["lines"][number]) {
  return "poLineId" in line ? line.poLineId : line.soLineId;
}
