"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { RfqStatus } from "@/lib/rfq";

const tones: Record<RfqStatus, "neutral" | "brand" | "success" | "warning"> = {
  draft: "neutral",
  sent: "brand",
  awarded: "success",
  converted: "success",
  cancelled: "warning",
};

/** Status of a request for quotation. */
export function RfqStatusBadge({ status }: { status: string }) {
  const t = useTranslations("rfq.status");
  return <Badge tone={tones[status as RfqStatus] ?? "neutral"}>{t(status as RfqStatus)}</Badge>;
}

const quoteTones: Record<string, "neutral" | "brand" | "success" | "warning"> = {
  received: "brand",
  awarded: "success",
  rejected: "neutral",
};

/** Status of one vendor's quote. */
export function QuoteStatusBadge({ status }: { status: string }) {
  const t = useTranslations("rfq.quoteStatus");
  return <Badge tone={quoteTones[status] ?? "neutral"}>{t.has(status) ? t(status) : status}</Badge>;
}
