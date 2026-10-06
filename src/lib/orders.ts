import type { components } from "@/lib/api/schema";
import { $api } from "@/lib/api/query";
import type { DocKind } from "@/lib/finance";

type S = components["schemas"];
export type Quotation = S["Quotation"];
export type SalesOrder = S["SalesOrder"];
export type PurchaseOrder = S["PurchaseOrder"];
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
  return "customer_id" in order ? order.customer_id : order.vendor_id;
}

export function orderDate(order: AnyOrder) {
  return "quote_date" in order ? order.quote_date : order.order_date;
}

/** Valid until (quotation), delivery date (sales order) or expected date (purchase order). */
export function orderSecondDate(order: AnyOrder) {
  if ("valid_until" in order) return order.valid_until;
  if ("delivery_date" in order) return order.delivery_date;
  return "expected_date" in order ? order.expected_date : undefined;
}

/** One quotation / sales order / purchase order by id. */
export function useOrder(kind: OrderKind, id: string | undefined) {
  const enabled = (k: OrderKind) => kind === k && Boolean(id);
  const params = { params: { path: { id: id ?? "" } } };
  const quotation = $api.useQuery("get", "/v1/sales/quotations/{id}", params, { enabled: enabled("quotation") });
  const sales = $api.useQuery("get", "/v1/sales/orders/{id}", params, { enabled: enabled("sales_order") });
  const purchase = $api.useQuery("get", "/v1/purchasing/orders/{id}", params, { enabled: enabled("purchase_order") });
  return kind === "quotation" ? quotation : kind === "sales_order" ? sales : purchase;
}

/** Remaining = ordered − already handled (received / delivered), never negative. */
export function remaining(ordered: string, done: string | undefined) {
  const left = Number(ordered) - Number(done ?? 0);
  return left > 0 ? left : 0;
}
