"use client";

import type {
  BillingInvoice,
  BillingPayment,
  PaymentMethod as SavedPaymentMethod,
  Plan,
  Subscription,
} from "@zerpto/sdk";
export type { Subscription, Plan, BillingInvoice } from "@zerpto/sdk";
import { ArrowLeftIcon } from "@heroicons/react/20/solid";
import {
  ArrowsRightLeftIcon,
  BanknotesIcon,
  BuildingLibraryIcon,
  CreditCardIcon,
  DevicePhoneMobileIcon,
  QrCodeIcon,
} from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useAllRows } from "@/lib/api/use-cursor-list";
import { sortPlans } from "@/lib/billing";

export const BILLING_PATH = "/settings/billing";
export const SUBSCRIPTION_KEY = ["get", "/v1/billing/subscription"];
export const INVOICES_KEY = ["get", "/v1/billing/invoices"];
export const PAYMENTS_KEY = ["get", "/v1/billing/payments"];
export const PAYMENT_METHODS_KEY = ["get", "/v1/billing/payment-methods"];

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
  const query = useApiQuery("/v1/plans", {}, () => sdk.plans.listPlans(), {
    staleTime: 10 * 60_000,
  });
  return { ...query, plans: query.data ? sortPlans(query.data.data) : [] };
}

export function planName(plans: Plan[], id: string) {
  return plans.find((plan) => plan.id === id)?.name ?? id.charAt(0).toUpperCase() + id.slice(1);
}

export function SubscriptionStatusBadge({ status }: { status: Subscription["status"] }) {
  const t = useTranslations("billing.subscriptionStatus");
  const tone = {
    trialing: "brand",
    active: "success",
    past_due: "warning",
    canceled: "neutral",
  } as const;
  return <Badge tone={tone[status]}>{t(status)}</Badge>;
}

export function InvoiceStatusBadge({ status }: { status: BillingInvoice["status"] }) {
  const t = useTranslations("billing.invoiceStatus");
  const tone = { open: "warning", paid: "success", void: "neutral" } as const;
  return <Badge tone={tone[status]}>{t(status)}</Badge>;
}

export function PaymentStatusBadge({ status }: { status: BillingPayment["status"] }) {
  const t = useTranslations("billing.paymentStatus");
  const tone = {
    pending: "neutral",
    paid: "success",
    expired: "neutral",
    failed: "warning",
  } as const;
  return <Badge tone={tone[status]}>{t(status)}</Badge>;
}

type Icon = React.ComponentType<React.SVGProps<SVGSVGElement>>;
type PaidMethod = NonNullable<BillingPayment["method"]>;

const METHOD_ICONS: Record<PaidMethod, Icon> = {
  ewallet: DevicePhoneMobileIcon,
  qris: QrCodeIcon,
  virtual_account: BuildingLibraryIcon,
  card: CreditCardIcon,
  direct_debit: ArrowsRightLeftIcon,
  other: BanknotesIcon,
};

/**
 * How a payment was made: the channel (such as OVO) when Xendit gave one, else the method. A
 * `pending` payment has neither yet, because the person hasn't chosen on the payment page.
 */
export function PaymentMethodLabel({
  payment,
}: {
  payment: Pick<BillingPayment, "method" | "channel" | "source">;
}) {
  const t = useTranslations("billing");
  if (!payment.method) return <span className="text-zinc-400">—</span>;
  const Icon = METHOD_ICONS[payment.method];
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      <Icon aria-hidden="true" className="size-4 text-zinc-400" />
      {payment.channel || t(`methods.${payment.method}`)}
      {payment.source === "auto_charge" && (
        <span className="text-xs text-zinc-500 dark:text-zinc-400">
          · {t("methods.autoCharge")}
        </span>
      )}
    </span>
  );
}

export function SavedMethodIcon({ type }: { type: SavedPaymentMethod["type"] }) {
  const Icon = METHOD_ICONS[type];
  return <Icon aria-hidden="true" className="size-5" />;
}

export function SavedMethodStatusBadge({ status }: { status: SavedPaymentMethod["status"] }) {
  const t = useTranslations("billing.savedMethods.status");
  const tone = { active: "success", invalid: "warning", expired: "neutral" } as const;
  return <Badge tone={tone[status]}>{t(status)}</Badge>;
}

/** GET /v1/billing/payment-methods: the methods saved for renewals (a handful at most). */
export function usePaymentMethods() {
  return useAllRows("/v1/billing/payment-methods");
}

export function BackToBilling() {
  const t = useTranslations("billing");
  return (
    <Link
      href={BILLING_PATH}
      className="focus-visible:outline-brand-600 inline-flex items-center gap-1.5 rounded text-sm font-medium text-zinc-500 hover:text-zinc-900 focus-visible:outline-2 dark:text-zinc-400 dark:hover:text-white"
    >
      <ArrowLeftIcon aria-hidden="true" className="size-4" />
      {t("backToBilling")}
    </Link>
  );
}
