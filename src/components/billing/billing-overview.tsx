"use client";

import { Tab, TabGroup, TabList, TabPanel, TabPanels } from "@headlessui/react";
import { ArrowDownTrayIcon, ExclamationTriangleIcon } from "@heroicons/react/20/solid";
import {
  AdjustmentsHorizontalIcon,
  BanknotesIcon,
  CreditCardIcon,
  DocumentTextIcon,
  RocketLaunchIcon,
} from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { useFormatter, useNow, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import type { PaymentMethod as SavedPaymentMethod } from "@zerpto/sdk";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { TableFrame, tableStyles } from "@/components/ui/data-table";
import { Card, EmptyState, PageHeader, QueryError, TableSkeleton } from "@/components/ui/page";
import { cancelSubscription, deletePaymentMethod } from "@/lib/api/billing-api";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useFormatMoney } from "@/lib/format";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { estimateTotal, priceFor } from "@/lib/billing";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { ManageSubscriptionDialog } from "./manage-subscription-dialog";
import { PayInvoiceDialog } from "./pay-invoice-dialog";
import {
  BILLING_PATH,
  type BillingInvoice,
  InvoiceStatusBadge,
  PAYMENT_METHODS_KEY,
  PaymentMethodLabel,
  PaymentStatusBadge,
  SavedMethodIcon,
  SavedMethodStatusBadge,
  type Plan,
  planName,
  SUBSCRIPTION_KEY,
  type Subscription,
  SubscriptionStatusBadge,
  usePaymentMethods,
  usePlans,
  useSubscription,
} from "./shared";

const PAGE_SIZE = 10;
/** Date-only API values (`YYYY-MM-DD`) are UTC midnight; format them in UTC so they don't shift. */
const DAY = { dateStyle: "medium" } as const;

/** Settings › Billing: plan summary, unpaid invoice, invoice and payment history. */
export function BillingOverview() {
  const t = useTranslations("billing");
  const sub = useSubscription();
  const { plans } = usePlans();
  const [paying, setPaying] = useState<BillingInvoice | null>(null);

  return (
    <div className="space-y-8">
      <PageHeader title={t("title")} description={t("description")} />

      <OpenInvoiceBanner pastDue={sub.subscription?.status === "past_due"} onPay={setPaying} />

      {sub.isPending ? (
        <PlanSkeleton />
      ) : sub.failed ? (
        <Card>
          <QueryError error={sub.error} onRetry={() => sub.refetch()} />
        </Card>
      ) : sub.subscription && sub.subscription.status !== "canceled" ? (
        <PlanCard subscription={sub.subscription} plans={plans} />
      ) : (
        <NoPlanCard ended={sub.subscription} />
      )}

      {sub.subscription && <PaymentMethods subscription={sub.subscription} />}

      <History onPay={setPaying} />

      <PayInvoiceDialog key={paying?.id} invoice={paying} onClose={() => setPaying(null)} />
    </div>
  );
}

function PlanSkeleton() {
  return (
    <Card className="animate-pulse p-8">
      <div aria-busy="true" className="space-y-4">
        <div className="h-3 w-24 rounded bg-zinc-200 dark:bg-white/10" />
        <div className="h-7 w-48 rounded bg-zinc-200 dark:bg-white/10" />
        <div className="h-3.5 w-64 rounded bg-zinc-200 dark:bg-white/10" />
        <div className="grid gap-4 pt-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-12 rounded-lg bg-zinc-200 dark:bg-white/10" />
          ))}
        </div>
      </div>
    </Card>
  );
}

function PlanCard({ subscription, plans }: { subscription: Subscription; plans: Plan[] }) {
  const t = useTranslations("billing");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const formatMoney = useFormatMoney();
  const [managing, setManaging] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const plan = plans.find((p) => p.id === subscription.plan);
  const cycle = subscription.billingCycle ?? "monthly";
  const price = plan && priceFor(plan, cycle);
  const estimate = plan && price ? estimateTotal(plan, price, subscription.seats) : null;
  const periodEnd = format.dateTime(new Date(subscription.currentPeriodEnd), DAY);
  const trialEnd = subscription.trialEndsAt ? new Date(subscription.trialEndsAt) : null;

  let timeline: React.ReactNode;
  if (subscription.cancelAtPeriodEnd) timeline = t("plan.endsOn", { date: periodEnd });
  else if (subscription.status === "trialing" && trialEnd)
    timeline = t("plan.trialEnds", {
      relative: format.relativeTime(trialEnd, now),
      date: format.dateTime(trialEnd, { dateStyle: "medium" }),
    });
  else if (subscription.status === "past_due") timeline = t("plan.pastDue");
  else timeline = t("plan.renewsOn", { date: periodEnd });

  return (
    <Card className="relative overflow-hidden">
      {/* Soft brand glow, decoration only. */}
      <div
        aria-hidden="true"
        className="bg-brand-500/10 dark:bg-brand-500/15 pointer-events-none absolute -top-32 -right-24 size-80 rounded-full blur-3xl"
      />
      <div className="relative p-6 sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
              {t("plan.current")}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl dark:text-white">
                {planName(plans, subscription.plan)}
              </h2>
              <SubscriptionStatusBadge status={subscription.status} />
            </div>
            <p
              className={clsx(
                "mt-2 text-sm",
                subscription.status === "past_due"
                  ? "text-danger-700 dark:text-danger-400 font-medium"
                  : "text-zinc-600 dark:text-zinc-400",
              )}
            >
              {timeline}
            </p>
          </div>

          {estimate && (
            <div className="sm:text-right">
              <p className="text-3xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">
                {formatMoney(estimate.total, estimate.currency)}
              </p>
              <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                {t(`per.${cycle}`)} · {t("plan.beforeTax")}
              </p>
            </div>
          )}
        </div>

        {subscription.cancelAtPeriodEnd && (
          <Alert tone="info" className="mt-6">
            {t("plan.cancelScheduled", { date: periodEnd })}
          </Alert>
        )}

        <dl className="mt-8 grid gap-6 border-t border-zinc-200 pt-6 sm:grid-cols-3 dark:border-white/10">
          <Stat label={t("plan.seats")}>
            {format.number(subscription.seats)}
            {plan && (
              <span className="mt-0.5 block text-xs font-normal text-zinc-500 dark:text-zinc-400">
                {t("plan.seatsBreakdown", {
                  included: Math.min(plan.includedSeats, subscription.seats),
                  extra: Math.max(0, subscription.seats - plan.includedSeats),
                })}
              </span>
            )}
          </Stat>
          <Stat label={t("plan.cycle")}>{t(`cycles.${cycle}`)}</Stat>
          <Stat label={t("plan.apiAddon")}>
            <span className="inline-flex items-center gap-2">
              <span
                aria-hidden="true"
                className={clsx(
                  "size-2 rounded-full",
                  subscription.apiAddon ? "bg-accent-500" : "bg-zinc-300 dark:bg-zinc-600",
                )}
              />
              {subscription.apiAddon ? t("plan.on") : t("plan.off")}
            </span>
          </Stat>
        </dl>
      </div>

      <div className="relative flex flex-col gap-3 border-t border-zinc-200 bg-zinc-50/80 px-6 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8 dark:border-white/10 dark:bg-white/[0.02]">
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link href={`${BILLING_PATH}/plans`} className={buttonStyles("primary")}>
            {t("changePlan")}
          </Link>
          <Button variant="secondary" onClick={() => setManaging(true)}>
            <AdjustmentsHorizontalIcon aria-hidden="true" className="size-5" />
            {t("manage.open")}
          </Button>
        </div>
        {!subscription.cancelAtPeriodEnd && (
          <Button variant="ghost" size="sm" onClick={() => setCancelling(true)}>
            {t("cancel.open")}
          </Button>
        )}
      </div>

      {managing && (
        <ManageSubscriptionDialog
          subscription={subscription}
          plan={plan}
          onClose={() => setManaging(false)}
        />
      )}
      <CancelDialog open={cancelling} periodEnd={periodEnd} onClose={() => setCancelling(false)} />
    </Card>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{label}</dt>
      <dd className="mt-1 text-base font-semibold text-zinc-900 dark:text-white">{children}</dd>
    </div>
  );
}

function NoPlanCard({ ended }: { ended: Subscription | undefined }) {
  const t = useTranslations("billing");
  const format = useFormatter();

  return (
    <Card className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="bg-brand-500/10 pointer-events-none absolute inset-x-0 -top-40 mx-auto size-96 rounded-full blur-3xl"
      />
      <div className="relative">
        <EmptyState
          icon={RocketLaunchIcon}
          title={ended ? t("none.endedTitle") : t("none.title")}
          description={
            ended
              ? t("none.endedBody", {
                  date: format.dateTime(new Date(ended.currentPeriodEnd), DAY),
                })
              : t("none.body")
          }
          action={
            <Link href={`${BILLING_PATH}/plans`} className={buttonStyles("primary")}>
              {t("none.cta")}
            </Link>
          }
        />
      </div>
    </Card>
  );
}

function CancelDialog({
  open,
  periodEnd,
  onClose,
}: {
  open: boolean;
  periodEnd: string;
  onClose: () => void;
}) {
  const t = useTranslations("billing.cancel");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);

  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      title={t("title")}
      description={t("body", { date: periodEnd })}
      confirmLabel={t("submit")}
      onConfirm={async () => {
        const result = await cancelSubscription(idempotencyKey);
        if (!result.ok) {
          if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
          toast.error(errorMessage(result));
          return false;
        }
        await queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_KEY });
        toast.success(t("done", { date: periodEnd }));
        return true;
      }}
    />
  );
}

/** Amber call-to-action for the newest open invoice. */
function OpenInvoiceBanner({
  pastDue,
  onPay,
}: {
  pastDue: boolean;
  onPay: (invoice: BillingInvoice) => void;
}) {
  const t = useTranslations("billing.openInvoice");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const invoices = useCursorList("/v1/billing/invoices", { limit: 1, filters: { status: "open" } });
  const open = invoices.rows[0];
  if (!open) return null;

  return (
    <div
      role="status"
      className="motion-safe:animate-fade-up bg-danger-50 ring-danger-200 dark:bg-danger-500/10 dark:ring-danger-500/20 flex flex-col gap-4 rounded-2xl p-5 ring-1 ring-inset sm:flex-row sm:items-center"
    >
      <span className="bg-danger-100 text-danger-700 dark:bg-danger-500/15 dark:text-danger-300 grid size-10 shrink-0 place-items-center rounded-xl">
        <ExclamationTriangleIcon aria-hidden="true" className="size-5" />
      </span>
      <div className="flex-1 text-sm">
        <p className="text-danger-900 dark:text-danger-200 font-semibold">
          {pastDue ? t("overdueTitle") : t("title")}
        </p>
        <p className="text-danger-800 dark:text-danger-300 mt-0.5">
          {t.rich("body", {
            number: open.number,
            amount: formatMoney(open.total.amount, open.total.currency),
            date: format.dateTime(new Date(open.date), DAY),
            strong: (chunks) => <strong className="font-semibold">{chunks}</strong>,
          })}
        </p>
      </div>
      <div className="flex gap-3">
        <Link
          href={`${BILLING_PATH}/invoices/${encodeURIComponent(open.id)}`}
          className={buttonStyles("secondary", undefined, "sm")}
        >
          {t("view")}
        </Link>
        <Button size="sm" onClick={() => onPay(open)}>
          {t("pay")}
        </Button>
      </div>
    </div>
  );
}

/** Saved payment methods (GET/DELETE /v1/billing/payment-methods): charged automatically for renewals. */
function PaymentMethods({ subscription }: { subscription: Subscription }) {
  const t = useTranslations("billing.savedMethods");
  const format = useFormatter();
  const queryClient = useQueryClient();
  const errorMessage = useApiErrorMessage();
  const methods = usePaymentMethods();
  const [removing, setRemoving] = useState<SavedPaymentMethod | null>(null);

  return (
    <section>
      <div className="mb-3">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("title")}</h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{t("description")}</p>
      </div>
      <Card className="overflow-hidden">
        {methods.isPending ? (
          <TableSkeleton rows={2} />
        ) : methods.isError ? (
          <QueryError error={methods.error} onRetry={() => methods.refetch()} />
        ) : methods.rows.length === 0 ? (
          <EmptyState icon={CreditCardIcon} title={t("empty")} description={t("emptyBody")} />
        ) : (
          <ul className="divide-y divide-zinc-200 dark:divide-white/10">
            {methods.rows.map((method) => (
              <li
                key={method.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-4 sm:px-6"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-zinc-100 text-zinc-600 dark:bg-white/10 dark:text-zinc-300">
                  <SavedMethodIcon type={method.type} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-zinc-900 dark:text-white">
                    {method.label}
                    <SavedMethodStatusBadge status={method.status} />
                    {method.id === subscription.paymentMethodId && (
                      <Badge tone="brand">{t("usedForRenewals")}</Badge>
                    )}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    {[
                      t(`types.${method.type}`),
                      method.expiresAt &&
                        t("expires", { date: format.dateTime(method.expiresAt, DAY) }),
                      method.lastUsedAt
                        ? t("lastUsed", { date: format.dateTime(method.lastUsedAt, DAY) })
                        : t("neverUsed"),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setRemoving(method)}>
                  {t("remove")}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={t("removeTitle")}
        description={removing ? t("removeBody", { label: removing.label }) : undefined}
        confirmLabel={t("remove")}
        onConfirm={async () => {
          if (!removing) return false;
          const result = await deletePaymentMethod(removing.id);
          if (!result.ok) {
            toast.error(errorMessage(result));
            if (result.code === "payment_method_not_found") {
              await queryClient.invalidateQueries({ queryKey: PAYMENT_METHODS_KEY });
            }
            return result.code === "payment_method_not_found";
          }
          // The subscription's `paymentMethodId` may now point at the next method.
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: PAYMENT_METHODS_KEY }),
            queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_KEY }),
          ]);
          toast.success(t("removed"));
          return true;
        }}
      />
    </section>
  );
}

function History({ onPay }: { onPay: (invoice: BillingInvoice) => void }) {
  const t = useTranslations("billing.history");
  const tabClass =
    "relative -mb-px border-b-2 border-transparent px-1 pb-3 text-sm font-medium text-zinc-500 transition-colors hover:text-zinc-900 focus:outline-none data-focus:outline-2 data-focus:outline-offset-2 data-focus:outline-brand-600 data-selected:border-brand-600 data-selected:text-zinc-900 dark:text-zinc-400 dark:hover:text-white dark:data-selected:border-brand-500 dark:data-selected:text-white";

  return (
    <section>
      <TabGroup>
        <TabList className="flex gap-6 border-b border-zinc-200 dark:border-white/10">
          <Tab className={tabClass}>{t("invoices")}</Tab>
          <Tab className={tabClass}>{t("payments")}</Tab>
        </TabList>
        <TabPanels className="mt-5">
          <TabPanel className="focus:outline-none">
            <InvoicesTable onPay={onPay} />
          </TabPanel>
          <TabPanel className="focus:outline-none">
            <PaymentsTable />
          </TabPanel>
        </TabPanels>
      </TabGroup>
    </section>
  );
}

function InvoicesTable({ onPay }: { onPay: (invoice: BillingInvoice) => void }) {
  const t = useTranslations("billing");
  const tc = useTranslations("common");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const invoices = useCursorList("/v1/billing/invoices", { limit: PAGE_SIZE });
  const rows = invoices.data?.pages.flatMap((page) => page.data) ?? [];

  return (
    <TableFrame>
      {invoices.isPending ? (
        <TableSkeleton rows={3} />
      ) : invoices.isError ? (
        <QueryError error={invoices.error} onRetry={() => invoices.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={DocumentTextIcon}
          title={t("history.noInvoices")}
          description={t("history.noInvoicesBody")}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className={tableStyles.table}>
            <thead className={tableStyles.thead}>
              <tr>
                <th scope="col" className={tableStyles.th}>
                  {t("history.invoice")}
                </th>
                <th scope="col" className={clsx(tableStyles.th, "hidden sm:table-cell")}>
                  {t("history.date")}
                </th>
                <th scope="col" className={clsx(tableStyles.th, "text-right")}>
                  {t("history.amount")}
                </th>
                <th scope="col" className={clsx(tableStyles.th, "hidden sm:table-cell")}>
                  {t("history.status")}
                </th>
                <th scope="col" className={tableStyles.th}>
                  <span className="sr-only">{tc("actions")}</span>
                </th>
              </tr>
            </thead>
            <tbody className={tableStyles.tbody}>
              {rows.map((invoice) => (
                <tr key={invoice.id} className={tableStyles.row}>
                  <td className={tableStyles.td}>
                    <Link
                      href={`${BILLING_PATH}/invoices/${encodeURIComponent(invoice.id)}`}
                      className="hover:text-brand-700 focus-visible:outline-brand-600 dark:hover:text-brand-400 font-medium whitespace-nowrap text-zinc-900 hover:underline focus-visible:outline-2 dark:text-white"
                    >
                      {invoice.number}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-2 sm:hidden">
                      <span className="text-xs whitespace-nowrap text-zinc-500 dark:text-zinc-400">
                        {format.dateTime(new Date(invoice.date), DAY)}
                      </span>
                      <InvoiceStatusBadge status={invoice.status} />
                    </div>
                  </td>
                  <td
                    className={clsx(
                      tableStyles.td,
                      "hidden text-zinc-500 sm:table-cell dark:text-zinc-400",
                    )}
                  >
                    {format.dateTime(new Date(invoice.date), DAY)}
                  </td>
                  <td
                    className={clsx(
                      tableStyles.td,
                      "text-right font-medium whitespace-nowrap text-zinc-900 tabular-nums dark:text-white",
                    )}
                  >
                    {formatMoney(invoice.total.amount, invoice.total.currency)}
                  </td>
                  <td className={clsx(tableStyles.td, "hidden sm:table-cell")}>
                    <InvoiceStatusBadge status={invoice.status} />
                  </td>
                  <td className={tableStyles.td}>
                    <div className="flex items-center justify-end gap-2">
                      {/* On phones the banner and invoice page carry the Pay action. */}
                      {invoice.status === "open" && (
                        <span className="hidden sm:block">
                          <Button size="sm" onClick={() => onPay(invoice)}>
                            {t("openInvoice.pay")}
                          </Button>
                        </span>
                      )}
                      {invoice.pdfUrl && (
                        <a
                          href={invoice.pdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={t("invoice.downloadFor", { number: invoice.number })}
                          className="focus-visible:outline-brand-600 rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 focus-visible:outline-2 dark:hover:bg-white/10 dark:hover:text-zinc-200"
                        >
                          <ArrowDownTrayIcon aria-hidden="true" className="size-5" />
                        </a>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <LoadMore list={invoices} />
    </TableFrame>
  );
}

function PaymentsTable() {
  const t = useTranslations("billing");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const payments = useCursorList("/v1/billing/payments", { limit: PAGE_SIZE });
  const rows = payments.data?.pages.flatMap((page) => page.data) ?? [];

  return (
    <TableFrame>
      {payments.isPending ? (
        <TableSkeleton rows={3} />
      ) : payments.isError ? (
        <QueryError error={payments.error} onRetry={() => payments.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={BanknotesIcon}
          title={t("history.noPayments")}
          description={t("history.noPaymentsBody")}
        />
      ) : (
        <div className="overflow-x-auto">
          <table className={tableStyles.table}>
            <thead className={tableStyles.thead}>
              <tr>
                <th scope="col" className={tableStyles.th}>
                  {t("history.date")}
                </th>
                <th scope="col" className={clsx(tableStyles.th, "hidden md:table-cell")}>
                  {t("history.method")}
                </th>
                <th scope="col" className={clsx(tableStyles.th, "text-right")}>
                  {t("history.amount")}
                </th>
                <th scope="col" className={tableStyles.th}>
                  {t("history.status")}
                </th>
                <th scope="col" className={clsx(tableStyles.th, "hidden sm:table-cell")}>
                  <span className="sr-only">{t("history.invoice")}</span>
                </th>
              </tr>
            </thead>
            <tbody className={tableStyles.tbody}>
              {rows.map((payment) => (
                <tr key={payment.id}>
                  <td className={clsx(tableStyles.td, "text-zinc-900 dark:text-white")}>
                    {format.dateTime(new Date(payment.paidAt ?? payment.createdAt), {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                    <div className="mt-1 text-xs text-zinc-500 md:hidden dark:text-zinc-400">
                      <PaymentMethodLabel payment={payment} />
                    </div>
                  </td>
                  <td
                    className={clsx(
                      tableStyles.td,
                      "hidden text-zinc-600 md:table-cell dark:text-zinc-300",
                    )}
                  >
                    <PaymentMethodLabel payment={payment} />
                  </td>
                  <td
                    className={clsx(
                      tableStyles.td,
                      "text-right font-medium whitespace-nowrap text-zinc-900 tabular-nums dark:text-white",
                    )}
                  >
                    {formatMoney(payment.amount.amount, payment.amount.currency)}
                  </td>
                  <td className={tableStyles.td}>
                    <PaymentStatusBadge status={payment.status} />
                  </td>
                  <td className={clsx(tableStyles.td, "hidden text-right sm:table-cell")}>
                    <Link
                      href={`${BILLING_PATH}/invoices/${encodeURIComponent(payment.invoiceId)}`}
                      className="text-brand-700 focus-visible:outline-brand-600 dark:text-brand-400 text-sm font-medium hover:underline focus-visible:outline-2"
                    >
                      {t("history.viewInvoice")}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <LoadMore list={payments} />
    </TableFrame>
  );
}

function LoadMore({
  list,
}: {
  list: { hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => unknown };
}) {
  const tc = useTranslations("common");
  if (!list.hasNextPage) return null;
  return (
    <div className="border-t border-zinc-200 py-2 pr-(--gutter) pl-(--row-start) text-center dark:border-white/10">
      <Button
        variant="ghost"
        size="sm"
        loading={list.isFetchingNextPage}
        onClick={() => list.fetchNextPage()}
      >
        {tc("loadMore")}
      </Button>
    </div>
  );
}
