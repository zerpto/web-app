import type { PurchaseOrder, Quotation, SalesOrder } from "@zerpto/sdk";
export type { Quotation, SalesOrder, PurchaseOrder } from "@zerpto/sdk";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import type { DocKind } from "@/lib/finance";

export type AnyOrder = Quotation | SalesOrder | PurchaseOrder;
export type OrderKind = "quotation" | "sales_order" | "purchase_order";
export type OrderStatus = Quotation["status"] | SalesOrder["status"] | PurchaseOrder["status"];

/** Everything that differs between quotations, sales orders and purchase orders. */
export const ORDERS = {
  quotation: {
    href: "/sales/quotations",
    path: "/v1/sales/quotations",
    party: "ar",
    statuses: ["draft", "sent", "accepted", "expired", "converted"],
  },
  sales_order: {
    href: "/sales/orders",
    path: "/v1/sales/orders",
    party: "ar",
    statuses: ["draft", "confirmed", "partially_delivered", "delivered", "invoiced", "cancelled"],
  },
  purchase_order: {
    href: "/purchases/orders",
    path: "/v1/purchasing/orders",
    party: "ap",
    statuses: [
      "draft",
      "pending_approval",
      "approved",
      "partially_received",
      "received",
      "closed",
      "cancelled",
    ],
  },
} as const satisfies Record<
  OrderKind,
  { href: string; path: string; party: DocKind; statuses: readonly OrderStatus[] }
>;

export function orderPartyId(order: AnyOrder) {
  return "customerId" in order ? order.customerId : order.vendorId;
}

export function orderDate(order: AnyOrder) {
  return "quoteDate" in order ? order.quoteDate : order.orderDate;
}

/** Valid until (quotation), delivery date (sales order) or expected date (purchase order). */
export function orderSecondDate(order: AnyOrder) {
  if ("validUntil" in order) return order.validUntil;
  if ("deliveryDate" in order) return order.deliveryDate;
  return "expectedDate" in order ? order.expectedDate : undefined;
}

/** One quotation / sales order / purchase order by id. */
export function useOrder(kind: OrderKind, id: string | undefined) {
  const enabled = (k: OrderKind) => kind === k && Boolean(id);
  const request = { id: id ?? "" };
  const quotation = useApiQuery(
    "/v1/sales/quotations/{id}",
    request,
    (r) => sdk.quotations.getQuotation(r),
    { enabled: enabled("quotation") },
  );
  const sales = useApiQuery(
    "/v1/sales/orders/{id}",
    request,
    (r) => sdk.salesOrders.getSalesOrder(r),
    { enabled: enabled("sales_order") },
  );
  const purchase = useApiQuery(
    "/v1/purchasing/orders/{id}",
    request,
    (r) => sdk.orders.getPurchaseOrder(r),
    { enabled: enabled("purchase_order") },
  );
  return kind === "quotation" ? quotation : kind === "sales_order" ? sales : purchase;
}

/** Remaining = ordered − already handled (received / delivered), never negative. */
export function remaining(ordered: string, done: string | undefined) {
  const left = Number(ordered) - Number(done ?? 0);
  return left > 0 ? left : 0;
}
