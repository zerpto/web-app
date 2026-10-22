"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { OrderStatus } from "@/lib/orders";

const tones: Record<OrderStatus, "neutral" | "brand" | "success" | "warning"> = {
  draft: "neutral",
  sent: "brand",
  accepted: "success",
  expired: "warning",
  converted: "success",
  confirmed: "brand",
  partially_delivered: "warning",
  delivered: "success",
  invoiced: "success",
  cancelled: "neutral",
  pending_approval: "warning",
  approved: "brand",
  partially_received: "warning",
  received: "success",
  closed: "neutral",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const t = useTranslations("orders.status");
  return <Badge tone={tones[status]}>{t(status)}</Badge>;
}

/** Draft / posted, shared by receipts, deliveries, adjustments and transfers. */
export function PostStatusBadge({ status }: { status: "draft" | "posted" }) {
  const t = useTranslations("orders.status");
  return (
    <Badge tone={status === "posted" ? "success" : "neutral"}>
      {t(status === "posted" ? "posted" : "draft")}
    </Badge>
  );
}

/** Whether a goods receipt has been billed (vendor invoice recorded against it). */
export function BillingBadge({ status }: { status: "unbilled" | "billed" }) {
  const t = useTranslations("fulfilment.billing");
  return <Badge tone={status === "billed" ? "success" : "warning"}>{t(status)}</Badge>;
}
