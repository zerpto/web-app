"use client";

import type { BillingInvoice, BillingPayment, Plan, Subscription } from "@zerpto/sdk";
export type { Subscription, Plan, BillingInvoice } from "@zerpto/sdk";
import { ArrowLeftIcon } from "@heroicons/react/20/solid";
import {
  ArrowsRightLeftIcon,
  BuildingLibraryIcon,
  CreditCardIcon,
  DevicePhoneMobileIcon,
  QrCodeIcon,
} from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { PaymentMethod } from "@/lib/api/billing-api";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { sortPlans } from "@/lib/billing";


export const BILLING_PATH = "/settings/billing";
export const SUBSCRIPTION_KEY = ["get", "/v1/billing/subscription"];
export const INVOICES_KEY = ["get", "/v1/billing/invoices"];
export const PAYMENTS_KEY = ["get", "/v1/billing/payments"];

function isNotFound(error: unknown) {
  return typeof error === "object" && error !== null && "status" in error && error.status === 404;
}

/**
 * GET /v1/billing/subscription. A 404 (not in the spec yet) is treated as "no subscription",
 * as is a `canceled` one, so the plan picker offers a fresh subscribe.
 */
export function useSubscription() {
  const query = useApiQuery("/v1/billing/subscription", {}, () => sdk.billing.getSubscription(), {
    retry: (count, error) => !isNotFound(error) && count < 1,
  });
  const none = isNotFound(query.error);
  return {
    ...query,
    subscription: query.data,
    none,
    /** Real failure (not "no subscription"). */
    failed: query.isError && !none,
    canSubscribe: none || query.data?.status === "canceled",
  };
}

/** GET /v1/plans (public). Few plans, so the first page is all of them. */
export function usePlans() {
  const query = useApiQuery("/v1/plans", {}, () => sdk.plans.listPlans(), { staleTime: 10 * 60_000 });
  return { ...query, plans: query.data ? sortPlans(query.data.data) : [] };
}

export function planName(plans: Plan[], id: string) {
  return plans.find((plan) => plan.id === id)?.name ?? id.charAt(0).toUpperCase() + id.slice(1);
}

export function SubscriptionStatusBadge({ status }: { status: Subscription["status"] }) {
  const t = useTranslations("billing.subscriptionStatus");
  const tone = { trialing: "brand", active: "success", past_due: "warning", canceled: "neutral" } as const;
  return <Badge tone={tone[status]}>{t(status)}</Badge>;
}

export function InvoiceStatusBadge({ status }: { status: BillingInvoice["status"] }) {
  const t = useTranslations("billing.invoiceStatus");
  const tone = { open: "warning", paid: "success", void: "neutral" } as const;
  return <Badge tone={tone[status]}>{t(status)}</Badge>;
}

export function PaymentStatusBadge({ status }: { status: BillingPayment["status"] }) {
  const t = useTranslations("billing.paymentStatus");
  const tone = { pending: "neutral", paid: "success", expired: "neutral", failed: "warning" } as const;
  return <Badge tone={tone[status]}>{t(status)}</Badge>;
}

export const paymentMethods: {
  value: PaymentMethod;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
}[] = [
  { value: "virtual_account", icon: BuildingLibraryIcon },
  { value: "qris", icon: QrCodeIcon },
  { value: "ewallet", icon: DevicePhoneMobileIcon },
  { value: "bank_transfer", icon: ArrowsRightLeftIcon },
  { value: "card", icon: CreditCardIcon },
];

export function PaymentMethodLabel({ method }: { method: PaymentMethod }) {
  const t = useTranslations("billing.methods");
  const Icon = paymentMethods.find((m) => m.value === method)?.icon ?? CreditCardIcon;
  return (
    <span className="inline-flex items-center gap-2">
      <Icon aria-hidden="true" className="size-4 text-zinc-400" />
      {t(method)}
    </span>
  );
}

export function BackToBilling() {
  const t = useTranslations("billing");
  return (
    <Link
      href={BILLING_PATH}
      className="inline-flex items-center gap-1.5 rounded text-sm font-medium text-zinc-500 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-zinc-400 dark:hover:text-white"
    >
      <ArrowLeftIcon aria-hidden="true" className="size-4" />
      {t("backToBilling")}
    </Link>
  );
}
