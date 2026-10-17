"use client";

import { ArrowDownTrayIcon, CheckCircleIcon } from "@heroicons/react/20/solid";
import { useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card, QueryError } from "@/components/ui/page";
import { InvoiceSkeleton } from "@/components/ui/skeletons";
import { Spinner } from "@/components/ui/spinner";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useFormatMoney } from "@/lib/format";
import { PayInvoiceDialog } from "./pay-invoice-dialog";
import {
  BackToBilling,
  INVOICES_KEY,
  InvoiceStatusBadge,
  PAYMENTS_KEY,
  PaymentMethodLabel,
  PaymentStatusBadge,
  SUBSCRIPTION_KEY,
} from "./shared";

export type CheckoutReturn = "success" | "cancelled" | null;

/** How long to poll for the webhook after the gateway sends the customer back. */
const CONFIRM_TIMEOUT_MS = 90_000;
const POLL_MS = 3_000;
const DAY = { dateStyle: "medium" } as const;

/**
 * GET /v1/billing/invoices/{id}. After Xendit redirects back (`?checkout=success`), polls
 * until the webhook marks the invoice paid: the redirect alone doesn't prove payment.
 */
export function InvoiceDetail({ id, checkout }: { id: string; checkout: CheckoutReturn }) {
  const t = useTranslations("billing.invoice");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const queryClient = useQueryClient();
  const [timedOut, setTimedOut] = useState(false);
  const [paying, setPaying] = useState(false);
  const awaitingWebhook = checkout === "success" && !timedOut;

  const invoice = useApiQuery("/v1/billing/invoices/{id}", { id }, (request) => sdk.billing.getBillingInvoice(request), {
      refetchInterval: (query) =>
        awaitingWebhook && query.state.data?.status === "open" ? POLL_MS : false,
    });
  const tenant = useApiQuery("/v1/tenant", {}, () => sdk.tenants.getTenant(), { retry: false });
  const status = invoice.data?.status;

  useEffect(() => {
    if (checkout !== "success") return;
    const timer = setTimeout(() => setTimedOut(true), CONFIRM_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [checkout]);

  // Once paid, the subscription (e.g. past_due → active) and history lists are stale.
  useEffect(() => {
    if (status !== "paid") return;
    for (const queryKey of [SUBSCRIPTION_KEY, INVOICES_KEY, PAYMENTS_KEY]) {
      queryClient.invalidateQueries({ queryKey });
    }
  }, [status, queryClient]);

  if (invoice.isPending) return <InvoiceSkeleton />;
  if (invoice.isError) {
    return (
      <div className="space-y-6">
        <BackToBilling />
        <Card>
          <QueryError error={invoice.error} onRetry={() => invoice.refetch()} />
        </Card>
      </div>
    );
  }

  const data = invoice.data;
  const currency = data.currency ?? data.total.currency;
  const money = (amount: string) => formatMoney(amount, currency);
  const billedTo = tenant.data;
  const address = billedTo?.address;

  return (
    <div className="space-y-6">
      <BackToBilling />

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
              {t("title", { number: data.number })}
            </h1>
            <InvoiceStatusBadge status={data.status} />
          </div>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {t("issued", { date: format.dateTime(new Date(data.date), DAY) })}
          </p>
        </div>
        <div className="flex shrink-0 gap-3">
          {data.pdfUrl && (
            <a
              href={data.pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonStyles("secondary")}
            >
              <ArrowDownTrayIcon aria-hidden="true" className="size-5" />
              {t("download")}
            </a>
          )}
          {/* Hidden while confirming, so a slow webhook doesn't invite a second payment. */}
          {data.status === "open" && !awaitingWebhook && (
            <Button onClick={() => setPaying(true)}>{t("payNow")}</Button>
          )}
        </div>
      </div>

      <CheckoutBanner
        checkout={checkout}
        status={data.status}
        timedOut={timedOut}
        onRetry={() => setPaying(true)}
      />

      <Card className="overflow-hidden">
        <div className="grid gap-8 p-6 sm:grid-cols-2 sm:p-8">
          <div>
            <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
              {t("billedTo")}
            </p>
            {billedTo ? (
              <div className="mt-2 space-y-0.5 text-sm text-zinc-700 dark:text-zinc-300">
                <p className="font-semibold text-zinc-900 dark:text-white">
                  {billedTo.legalName || billedTo.name}
                </p>
                {billedTo.taxId && <p>{t("npwp", { value: billedTo.taxId })}</p>}
                {address?.line1 && <p>{address.line1}</p>}
                {address?.line2 && <p>{address.line2}</p>}
                {(address?.district || address?.postalCode) && (
                  <p>{[address.district, address.province, address.postalCode].filter(Boolean).join(", ")}</p>
                )}
              </div>
            ) : (
              <div className="mt-2 h-10 w-40 animate-pulse rounded bg-zinc-100 dark:bg-white/10" />
            )}
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
            <Meta label={t("issuedOn")}>{format.dateTime(new Date(data.date), DAY)}</Meta>
            <Meta label={t("due")}>{format.dateTime(new Date(data.dueDate), DAY)}</Meta>
            <Meta label={t("period")}>
              {format.dateTimeRange(new Date(data.periodStart), new Date(data.periodEnd), DAY)}
            </Meta>
            {data.paidAt && (
              <Meta label={t("paidOn")}>
                {format.dateTime(new Date(data.paidAt), { dateStyle: "medium" })}
              </Meta>
            )}
          </dl>
        </div>

        <div className="overflow-x-auto border-t border-zinc-200 dark:border-white/10">
          <table className="min-w-full text-sm">
            <thead className="bg-zinc-50 text-left text-xs text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
              <tr>
                <th scope="col" className="px-6 py-3 font-medium sm:px-8">{t("item")}</th>
                <th scope="col" className="px-6 py-3 text-right font-medium">{t("qty")}</th>
                <th scope="col" className="hidden px-6 py-3 text-right font-medium sm:table-cell">{t("unitPrice")}</th>
                <th scope="col" className="px-6 py-3 text-right font-medium sm:px-8">{t("amount")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
              {data.lines.map((line, index) => (
                <tr key={index}>
                  <td className="px-6 py-4 text-zinc-900 sm:px-8 dark:text-white">{line.description}</td>
                  <td className="px-6 py-4 text-right text-zinc-600 tabular-nums dark:text-zinc-300">
                    {format.number(Number(line.quantity))}
                  </td>
                  <td className="hidden px-6 py-4 text-right text-zinc-600 tabular-nums sm:table-cell dark:text-zinc-300">
                    {money(line.unitPrice)}
                  </td>
                  <td className="px-6 py-4 text-right font-medium text-zinc-900 tabular-nums sm:px-8 dark:text-white">
                    {money(line.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end border-t border-zinc-200 bg-zinc-50/60 px-6 py-6 sm:px-8 dark:border-white/10 dark:bg-white/[0.02]">
          <dl className="w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <dt>{t("subtotal")}</dt>
              <dd className="tabular-nums">{money(data.subtotal)}</dd>
            </div>
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <dt>{t("tax")}</dt>
              <dd className="tabular-nums">{money(data.taxTotal)}</dd>
            </div>
            <div className="flex justify-between border-t border-zinc-200 pt-3 text-base font-semibold text-zinc-900 dark:border-white/10 dark:text-white">
              <dt>{t("total")}</dt>
              <dd className="tabular-nums">{formatMoney(data.total.amount, data.total.currency)}</dd>
            </div>
          </dl>
        </div>
      </Card>

      <InvoicePayments invoiceId={id} />

      <PayInvoiceDialog
        key={paying ? "open" : "closed"}
        invoice={paying ? data : null}
        onClose={() => setPaying(false)}
      />
    </div>
  );
}

function Meta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-zinc-500 dark:text-zinc-400">{label}</dt>
      <dd className="mt-0.5 font-medium text-zinc-900 dark:text-white">{children}</dd>
    </div>
  );
}

function CheckoutBanner({
  checkout,
  status,
  timedOut,
  onRetry,
}: {
  checkout: CheckoutReturn;
  status: "open" | "paid" | "void";
  timedOut: boolean;
  onRetry: () => void;
}) {
  const t = useTranslations("billing.checkout");

  if (checkout === "success" && status === "paid") {
    return (
      <div
        role="status"
        className="motion-safe:animate-fade-up flex items-start gap-3 rounded-2xl bg-accent-50 p-5 ring-1 ring-accent-200 ring-inset dark:bg-accent-500/10 dark:ring-accent-500/20"
      >
        <CheckCircleIcon aria-hidden="true" className="size-6 shrink-0 text-accent-600 dark:text-accent-400" />
        <div className="text-sm">
          <p className="font-semibold text-accent-900 dark:text-accent-200">{t("paidTitle")}</p>
          <p className="mt-0.5 text-accent-800 dark:text-accent-300">{t("paidBody")}</p>
        </div>
      </div>
    );
  }
  if (status !== "open") return null;

  if (checkout === "success" && !timedOut) {
    return (
      <div
        role="status"
        className="flex items-start gap-3 rounded-2xl bg-zinc-50 p-5 ring-1 ring-zinc-200 ring-inset dark:bg-white/5 dark:ring-white/10"
      >
        <Spinner className="mt-0.5 size-5 shrink-0 text-brand-600 dark:text-brand-400" />
        <div className="text-sm">
          <p className="font-semibold text-zinc-900 dark:text-white">{t("confirmingTitle")}</p>
          <p className="mt-0.5 text-zinc-600 dark:text-zinc-400">{t("confirmingBody")}</p>
        </div>
      </div>
    );
  }
  if (checkout === "success") return <Alert tone="info">{t("slow")}</Alert>;
  if (checkout === "cancelled") {
    return (
      <Alert tone="info">
        {t("cancelled")}{" "}
        <button
          type="button"
          onClick={onRetry}
          className="font-semibold underline underline-offset-2 hover:no-underline"
        >
          {t("tryAgain")}
        </button>
      </Alert>
    );
  }
  return null;
}

/** GET /v1/billing/payments?invoice_id=: every attempt, including expired and failed ones. */
function InvoicePayments({ invoiceId }: { invoiceId: string }) {
  const t = useTranslations("billing");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const payments = useCursorList("/v1/billing/payments", { filters: { invoiceId: invoiceId } });
  const rows = payments.data?.pages.flatMap((page) => page.data) ?? [];
  if (rows.length === 0) return null;

  return (
    <section>
      <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("invoice.attempts")}</h2>
      <Card className="mt-3 divide-y divide-zinc-200 dark:divide-white/10">
        {rows.map((payment) => (
          <div key={payment.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-6 py-4 text-sm">
            <span className="min-w-40 text-zinc-900 dark:text-white">
              {format.dateTime(new Date(payment.paidAt ?? payment.createdAt), {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </span>
            <span className="flex-1 text-zinc-600 dark:text-zinc-300">
              <PaymentMethodLabel payment={payment} />
            </span>
            <span className="font-medium text-zinc-900 tabular-nums dark:text-white">
              {formatMoney(payment.amount.amount, payment.amount.currency)}
            </span>
            <PaymentStatusBadge status={payment.status} />
          </div>
        ))}
      </Card>
    </section>
  );
}
