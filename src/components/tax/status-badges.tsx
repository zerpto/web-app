"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { TaxInvoiceStatus } from "@/lib/tax";

const tones = {
  pending: "warning",
  exported: "brand",
  issued: "success",
  cancelled: "neutral",
} as const;

export function TaxInvoiceBadge({ status }: { status: TaxInvoiceStatus }) {
  const t = useTranslations("taxInvoices.status");
  return (
    <Badge dot tone={tones[status]}>
      {t(status)}
    </Badge>
  );
}
