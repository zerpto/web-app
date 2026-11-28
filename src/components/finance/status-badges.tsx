"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { InvoiceStatus } from "@/lib/finance";

const docTones = {
  draft: "neutral",
  posted: "brand",
  partially_paid: "warning",
  paid: "success",
  void: "neutral",
} as const;

export function DocStatusBadge({ status }: { status: InvoiceStatus }) {
  const t = useTranslations("finance.docStatus");
  return <Badge tone={docTones[status]}>{t(status)}</Badge>;
}

export function ActiveBadge({ status }: { status: "active" | "archived" }) {
  const t = useTranslations("finance.recordStatus");
  return status === "archived" ? <Badge>{t("archived")}</Badge> : null;
}

export function PeriodBadge({ status }: { status: "open" | "closed" }) {
  const t = useTranslations("finance.periodStatus");
  return <Badge tone={status === "open" ? "success" : "neutral"}>{t(status)}</Badge>;
}

export function JournalBadge({ status }: { status: "posted" | "reversed" }) {
  const t = useTranslations("finance.journalStatus");
  return <Badge tone={status === "posted" ? "success" : "neutral"}>{t(status)}</Badge>;
}

const paymentTones = {
  draft: "neutral",
  posted: "success",
  cancelled: "neutral",
  void: "neutral",
} as const;

export function PaymentStatusBadge({ status }: { status: keyof typeof paymentTones }) {
  const t = useTranslations("payments.status");
  return <Badge tone={paymentTones[status]}>{t(status)}</Badge>;
}

const expenseTones = {
  draft: "neutral",
  posted: "success",
  cancelled: "neutral",
  void: "neutral",
} as const;

export function ExpenseStatusBadge({ status }: { status: keyof typeof expenseTones }) {
  const t = useTranslations("expenses.status");
  return <Badge tone={expenseTones[status]}>{t(status)}</Badge>;
}

export function IncomeStatusBadge({ status }: { status: keyof typeof expenseTones }) {
  const t = useTranslations("income.status");
  return <Badge tone={expenseTones[status]}>{t(status)}</Badge>;
}
