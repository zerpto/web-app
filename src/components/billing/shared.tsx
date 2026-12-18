"use client";

import type {
  BillingInvoice,
  BillingPayment,
  CreditEntry,
  PaymentMethod as SavedPaymentMethod,
  Subscription,
} from "@zerpto/sdk";
export type { Subscription, BillingInvoice, BillingInvoiceDetail, SeatPrice } from "@zerpto/sdk";
import { ArrowLeftIcon } from "@heroicons/react/20/solid";
import {
  ArrowsRightLeftIcon,
  BanknotesIcon,
  BuildingLibraryIcon,
  CreditCardIcon,
  DevicePhoneMobileIcon,
  QrCodeIcon,
} from "@heroicons/react/24/outline";
import type { QueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useAllRows } from "@/lib/api/use-cursor-list";
import { pickSeatPrice } from "@/lib/billing";

export const BILLING_PATH = "/settings/billing";
export const PRICING_PATH = "/settings/billing/plans";
export const SUBSCRIPTION_KEY = ["get", "/v1/billing/subscription"];
export const INVOICES_KEY = ["get", "/v1/billing/invoices"];
export const PAYMENTS_KEY = ["get", "/v1/billing/payments"];
export const PAYMENT_METHODS_KEY = ["get", "/v1/billing/payment-methods"];
export const CREDIT_KEY = ["get", "/v1/billing/credit"];
const ME_KEY = ["get", "/v1/auth/me"];
const PERMISSIONS_KEY = ["get", "/v1/iam/permissions"];
const MENU_KEY = ["get", "/v1/iam/menu"];

/**
 * Everything a billing change can move: the subscription and its seats, the invoices and
 * payments, the credit (applied first to every invoice), `/auth/me` (`trialAvailable`, `access`,
 * the permissions the plan allows), the permission catalogue (`locked`, behind the menu locks) and
 * the sidebar menu, which only holds what the plan includes.
 */
export function invalidateBilling(queryClient: QueryClient) {
  return Promise.all(
    [
      SUBSCRIPTION_KEY,
      INVOICES_KEY,
      PAYMENTS_KEY,
      CREDIT_KEY,
      ME_KEY,
      PERMISSIONS_KEY,
      MENU_KEY,
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );
}

/** GET /v1/billing/subscription: status (`free`, `trial`, `paid`, `overdue`), seats and dates. */
export function useSubscription({ enabled = true }: { enabled?: boolean } = {}) {
  const query = useApiQuery("/v1/billing/subscription", {}, () => sdk.billing.getSubscription(), {
    enabled,
  });
  return { ...query, subscription: query.data };
}

/** GET /v1/auth/me: `trialAvailable`, `phoneVerified` and `access` for the billing screens. */
export function useMe() {
  return useApiQuery("/v1/auth/me", {}, () => sdk.authentication.getMe());
}

/** GET /v1/billing/pricing (public): one price per seat per month, PPN included. */
export function useSeatPrice() {
  const query = useApiQuery("/v1/billing/pricing", {}, () => sdk.pricing.getPricing(), {
    staleTime: 10 * 60_000,
  });
  return { ...query, price: query.data ? pickSeatPrice(query.data.data) : undefined };
}

/** GET /v1/billing/features (public): which features are basic and which need the trial or a payment. */
export function useFeatures() {
  const query = useApiQuery("/v1/billing/features", {}, () => sdk.pricing.listFeatures(), {
    staleTime: 10 * 60_000,
  });
  return { ...query, features: query.data?.data ?? [] };
}

/** GET /v1/billing/credit: the prepaid balance, applied first to every invoice. */
export function useCreditBalance() {
  const query = useApiQuery("/v1/billing/credit", {}, () => sdk.billing.getCreditBalance());
  return { ...query, balance: query.data?.balance };
}

export function SubscriptionStatusBadge({ status }: { status: Subscription["status"] }) {
  const t = useTranslations("billing.subscriptionStatus");
  const tone = { free: "neutral", trial: "brand", paid: "success", overdue: "warning" } as const;
  return (
    <Badge dot tone={tone[status]}>
      {t(status)}
    </Badge>
  );
}

export function InvoiceStatusBadge({ status }: { status: BillingInvoice["status"] }) {
  const t = useTranslations("billing.invoiceStatus");
  const tone = { open: "warning", paid: "success", expired: "neutral", void: "neutral" } as const;
  return (
    <Badge dot tone={tone[status]}>
      {t(status)}
    </Badge>
  );
}

export function PaymentStatusBadge({ status }: { status: BillingPayment["status"] }) {
  const t = useTranslations("billing.paymentStatus");
  const tone = {
    pending: "neutral",
    paid: "success",
    expired: "neutral",
    failed: "warning",
  } as const;
  return (
    <Badge dot tone={tone[status]}>
      {t(status)}
    </Badge>
  );
}

/** What an invoice is for: the first subscription, a renewal or seats added mid-period. */
export function useInvoiceKind() {
  const t = useTranslations("billing.invoiceKind");
  return (kind: BillingInvoice["kind"]) => t(kind);
}

export function useCreditEntryType() {
  const t = useTranslations("billing.credit.entryType");
  return (type: CreditEntry["type"]) => t(type);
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
    <span className="inline-flex items-center gap-x-2 whitespace-nowrap">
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
  return (
    <Badge dot tone={tone[status]}>
      {t(status)}
    </Badge>
  );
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
