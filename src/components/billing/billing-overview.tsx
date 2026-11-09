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
import { useState } from "react";
import { toast } from "sonner";
import type { PaymentMethod as SavedPaymentMethod } from "@zerpto/sdk";
import { TextLink } from "@/components/ui/text-link";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Can } from "@/components/ui/can";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Section, detailStyles } from "@/components/ui/detail";
import {
  EmptyState,
  PageContainer,
  PageHeader,
  QueryError,
  TableSkeleton,
} from "@/components/ui/page";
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
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} />

      <Section.Wrapper>
        <OpenInvoiceBanner pastDue={sub.subscription?.status === "past_due"} onPay={setPaying} />

        {sub.isPending ? (
          <PlanSkeleton />
        ) : sub.failed ? (
          <Section>
            <QueryError error={sub.error} onRetry={() => sub.refetch()} />
          </Section>
        ) : sub.subscription && sub.subscription.status !== "canceled" ? (
          <PlanCard subscription={sub.subscription} plans={plans} />
        ) : (
          <NoPlanCard ended={sub.subscription} />
        )}

        {sub.subscription && <PaymentMethods subscription={sub.subscription} />}

        <History onPay={setPaying} />
      </Section.Wrapper>

      <PayInvoiceDialog key={paying?.id} invoice={paying} onClose={() => setPaying(null)} />
    </PageContainer>
  );
}

function PlanSkeleton() {
  return (
    <Section>
      <Section.Content className="animate-pulse">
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
      </Section.Content>
    </Section>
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
    <Section>
      <Section.Content>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
              {t("plan.current")}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <h2 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-white">
                {planName(plans, subscription.plan)}
              </h2>
              <SubscriptionStatusBadge status={subscription.status} />
            </div>
            <p
              className={clsx(
                "mt-1.5 text-sm",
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
              <p className="text-xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">
                {formatMoney(estimate.total, estimate.currency)}
              </p>
              <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
                {t(`per.${cycle}`)} · {t("plan.beforeTax")}
              </p>
            </div>
          )}
        </div>

        {subscription.cancelAtPeriodEnd && (
          <Alert tone="info" className="mt-4">
            {t("plan.cancelScheduled", { date: periodEnd })}
          </Alert>
        )}
      </Section.Content>

      <dl
        className={clsx(
          detailStyles.grid,
          "border-t border-zinc-200 sm:grid-cols-3 dark:border-white/10",
        )}
      >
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

      <Section.Content className="flex flex-col gap-3 border-t border-zinc-200 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
        <div className="flex flex-col gap-3 sm:flex-row">
          <Can>
            <TextLink href={`${BILLING_PATH}/plans`} variant="primary">
              {t("changePlan")}
            </TextLink>
            <Button variant="secondary" onClick={() => setManaging(true)}>
              <AdjustmentsHorizontalIcon aria-hidden="true" className="size-5" />
              {t("manage.open")}
            </Button>
          </Can>
        </div>
        {!subscription.cancelAtPeriodEnd && (
          <Can>
            <Button variant="ghost" size="sm" onClick={() => setCancelling(true)}>
              {t("cancel.open")}
            </Button>
          </Can>
        )}
      </Section.Content>

      {managing && (
        <ManageSubscriptionDialog
          subscription={subscription}
          plan={plan}
          onClose={() => setManaging(false)}
        />
      )}
      <CancelDialog open={cancelling} periodEnd={periodEnd} onClose={() => setCancelling(false)} />
    </Section>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{label}</dt>
      <dd className="mt-1 text-sm font-semibold text-zinc-900 dark:text-white">{children}</dd>
    </div>
  );
}

function NoPlanCard({ ended }: { ended: Subscription | undefined }) {
  const t = useTranslations("billing");
  const format = useFormatter();

  return (
    <Section>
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
          <Can>
            <TextLink href={`${BILLING_PATH}/plans`} variant="primary">
              {t("none.cta")}
            </TextLink>
          </Can>
        }
      />
    </Section>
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

/** Red call-to-action for the newest open invoice, full-bleed like other page banners. */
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
      className="bleed bg-danger-50 border-danger-200 dark:bg-danger-500/10 dark:border-danger-500/20 flex flex-col gap-3 border-y py-2.5 pr-(--gutter) pl-(--row-start) sm:flex-row sm:items-center"
    >
      <ExclamationTriangleIcon
        aria-hidden="true"
        className="text-danger-700 dark:text-danger-300 size-5 shrink-0"
      />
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
        <TextLink
          href={`${BILLING_PATH}/invoices/${encodeURIComponent(open.id)}`}
          variant="secondary"
          size="sm"
        >
          {t("view")}
        </TextLink>
        <Can>
          <Button size="sm" onClick={() => onPay(open)}>
            {t("pay")}
          </Button>
        </Can>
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
    <Section title={t("title")} subtitle={t("description")}>
      {methods.isPending ? (
        <TableSkeleton rows={2} />
      ) : methods.isError ? (
        <QueryError error={methods.error} onRetry={() => methods.refetch()} />
      ) : methods.rows.length === 0 ? (
        <EmptyState icon={CreditCardIcon} title={t("empty")} description={t("emptyBody")} />
      ) : (
        <ul className="divide-y divide-zinc-200 border-t border-zinc-200 dark:divide-white/10 dark:border-white/10">
          {methods.rows.map((method) => (
            <li
              key={method.id}
              className={clsx(detailStyles.row, "flex flex-wrap items-center gap-x-4 gap-y-2")}
            >
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-zinc-100 text-zinc-600 dark:bg-white/10 dark:text-zinc-300">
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
              <Can>
                <Button variant="ghost" size="sm" onClick={() => setRemoving(method)}>
                  {t("remove")}
                </Button>
              </Can>
            </li>
          ))}
        </ul>
      )}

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
    </Section>
  );
}

function History({ onPay }: { onPay: (invoice: BillingInvoice) => void }) {
  const t = useTranslations("billing.history");
  const tabClass =
    "relative -mb-px border-b-2 border-transparent px-1 pb-2 text-sm font-medium text-zinc-500 transition-colors hover:text-zinc-900 focus:outline-none data-focus:outline-2 data-focus:outline-offset-2 data-focus:outline-brand-600 data-selected:border-brand-600 data-selected:text-zinc-900 dark:text-zinc-400 dark:hover:text-white dark:data-selected:border-brand-500 dark:data-selected:text-white";

  return (
    <Section>
      <TabGroup>
        <TabList className="flex gap-6 border-b border-zinc-200 pt-3 pr-(--gutter) pl-(--row-start) dark:border-white/10">
          <Tab className={tabClass}>{t("invoices")}</Tab>
          <Tab className={tabClass}>{t("payments")}</Tab>
        </TabList>
        <TabPanels>
          <TabPanel className="focus:outline-none">
            <InvoicesTable onPay={onPay} />
          </TabPanel>
          <TabPanel className="focus:outline-none">
            <PaymentsTable />
          </TabPanel>
        </TabPanels>
      </TabGroup>
    </Section>
  );
}

function InvoicesTable({ onPay }: { onPay: (invoice: BillingInvoice) => void }) {
  const t = useTranslations("billing");
  const tc = useTranslations("common");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const invoices = useCursorList("/v1/billing/invoices", { limit: PAGE_SIZE });

  const columns: Column<BillingInvoice>[] = [
    {
      id: "number",
      header: t("history.invoice"),
      cell: (invoice) => (
        <div>
          <TextLink
            href={`${BILLING_PATH}/invoices/${encodeURIComponent(invoice.id)}`}
            className="font-medium whitespace-nowrap"
          >
            {invoice.number}
          </TextLink>
          {/* Below `lg` the date column is hidden; show it under the number. */}
          <p className="text-xs text-zinc-500 lg:hidden dark:text-zinc-400">
            {format.dateTime(new Date(invoice.date), DAY)}
          </p>
        </div>
      ),
    },
    {
      id: "date",
      header: t("history.date"),
      hideBelow: "lg",
      cell: (invoice) => (
        <span className="text-zinc-500 dark:text-zinc-400">
          {format.dateTime(new Date(invoice.date), DAY)}
        </span>
      ),
    },
    {
      id: "amount",
      header: t("history.amount"),
      align: "right",
      cell: (invoice) => (
        <span className="font-medium text-zinc-900 tabular-nums dark:text-white">
          {formatMoney(invoice.total.amount, invoice.total.currency)}
        </span>
      ),
    },
    {
      id: "status",
      header: t("history.status"),
      cell: (invoice) => <InvoiceStatusBadge status={invoice.status} />,
    },
    {
      id: "actions",
      header: tc("actions"),
      srOnly: true,
      align: "right",
      cell: (invoice) => (
        <div className="flex items-center justify-end gap-2">
          {/* On phones the banner and invoice page carry the Pay action. */}
          {invoice.status === "open" && (
            <span className="hidden sm:block">
              <Can>
                <Button size="sm" onClick={() => onPay(invoice)}>
                  {t("openInvoice.pay")}
                </Button>
              </Can>
            </span>
          )}
          {invoice.pdfUrl && (
            <a
              href={invoice.pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("invoice.downloadFor", { number: invoice.number })}
              className="focus-visible:outline-brand-600 rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 focus-visible:outline-2 dark:hover:bg-white/10 dark:hover:text-zinc-200"
            >
              <ArrowDownTrayIcon aria-hidden="true" className="size-5" />
            </a>
          )}
        </div>
      ),
    },
  ];

  return (
    <DataTable
      list={invoices}
      columns={columns}
      rowKey={(invoice) => invoice.id}
      empty={
        <EmptyState
          icon={DocumentTextIcon}
          title={t("history.noInvoices")}
          description={t("history.noInvoicesBody")}
        />
      }
    />
  );
}

function PaymentsTable() {
  const t = useTranslations("billing");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const payments = useCursorList("/v1/billing/payments", { limit: PAGE_SIZE });

  const columns: Column<(typeof payments.rows)[number]>[] = [
    {
      id: "date",
      header: t("history.date"),
      cell: (payment) => (
        <div>
          <span className="text-zinc-900 dark:text-white">
            {format.dateTime(new Date(payment.paidAt ?? payment.createdAt), {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </span>
          {/* Below `lg` the method column is hidden; show it under the date. */}
          <p className="text-xs text-zinc-500 lg:hidden dark:text-zinc-400">
            <PaymentMethodLabel payment={payment} />
          </p>
        </div>
      ),
    },
    {
      id: "method",
      header: t("history.method"),
      hideBelow: "lg",
      cell: (payment) => (
        <span className="text-zinc-600 dark:text-zinc-300">
          <PaymentMethodLabel payment={payment} />
        </span>
      ),
    },
    {
      id: "amount",
      header: t("history.amount"),
      align: "right",
      cell: (payment) => (
        <span className="font-medium text-zinc-900 tabular-nums dark:text-white">
          {formatMoney(payment.amount.amount, payment.amount.currency)}
        </span>
      ),
    },
    {
      id: "status",
      header: t("history.status"),
      cell: (payment) => <PaymentStatusBadge status={payment.status} />,
    },
    {
      id: "invoice",
      header: t("history.invoice"),
      srOnly: true,
      align: "right",
      hideBelow: "sm",
      cell: (payment) => (
        <TextLink
          href={`${BILLING_PATH}/invoices/${encodeURIComponent(payment.invoiceId)}`}
          className="text-sm font-medium"
        >
          {t("history.viewInvoice")}
        </TextLink>
      ),
    },
  ];

  return (
    <DataTable
      list={payments}
      columns={columns}
      rowKey={(payment) => payment.id}
      empty={
        <EmptyState
          icon={BanknotesIcon}
          title={t("history.noPayments")}
          description={t("history.noPaymentsBody")}
        />
      }
    />
  );
}
