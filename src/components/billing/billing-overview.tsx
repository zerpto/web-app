"use client";

import { Tab, TabGroup, TabList, TabPanel, TabPanels } from "@headlessui/react";
import { ArrowDownTrayIcon, ExclamationTriangleIcon } from "@heroicons/react/20/solid";
import {
  ArrowUturnLeftIcon,
  BanknotesIcon,
  CreditCardIcon,
  DocumentTextIcon,
  MinusCircleIcon,
  PlusCircleIcon,
  RocketLaunchIcon,
  SparklesIcon,
  WalletIcon,
} from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import Decimal from "decimal.js";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { toast } from "sonner";
import type { CreditEntry, PaymentMethod as SavedPaymentMethod } from "@zerpto/sdk";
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
import { TextLink } from "@/components/ui/text-link";
import { cancelSubscription, deletePaymentMethod, refundCredit } from "@/lib/api/billing-api";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { freeSeats, renewalDueAt, seatsTotal } from "@/lib/billing";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { useCanManage } from "@/lib/permissions";
import {
  BILLING_PATH,
  type BillingInvoice,
  CREDIT_KEY,
  InvoiceStatusBadge,
  invalidateBilling,
  PAYMENT_METHODS_KEY,
  PaymentMethodLabel,
  PaymentStatusBadge,
  PRICING_PATH,
  SavedMethodIcon,
  SavedMethodStatusBadge,
  type SeatPrice,
  SUBSCRIPTION_KEY,
  type Subscription,
  SubscriptionStatusBadge,
  useCreditBalance,
  useCreditEntryType,
  useInvoiceKind,
  useMe,
  usePaymentMethods,
  useSeatPrice,
  useSubscription,
} from "./shared";
import {
  AddSeatsDialog,
  ScheduleSeatsDialog,
  StartTrialDialog,
  SubscribeDialog,
  TopUpDialog,
  usePayFlow,
} from "./subscription-dialogs";
import { ContactSalesBand } from "./contact-sales";

const PAGE_SIZE = 10;
const DATE_TIME = { dateStyle: "medium", timeStyle: "short" } as const;

/** Settings › Billing: plan state and seats, unpaid invoice, credit, saved methods and history. */
export function BillingOverview() {
  const t = useTranslations("billing");
  const sub = useSubscription();
  const { price } = useSeatPrice();
  const payFlow = usePayFlow();

  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} />

      <Section.Wrapper>
        <OpenInvoiceBanner overdue={sub.subscription?.status === "overdue"} onPay={payFlow.pay} />
        {/* Xendit sends the person back with `?topup=` after a credit top-up. */}
        <Suspense>
          <TopUpReturn />
        </Suspense>

        {sub.subscription ? (
          <PlanCard subscription={sub.subscription} price={price} onInvoice={payFlow.pay} />
        ) : sub.isError ? (
          <Section>
            <QueryError error={sub.error} onRetry={() => sub.refetch()} />
          </Section>
        ) : (
          <PlanSkeleton />
        )}

        {sub.subscription && <CreditCard subscription={sub.subscription} price={price} />}
        {sub.subscription && sub.subscription.status !== "free" && (
          <PaymentMethods subscription={sub.subscription} />
        )}

        <History onPay={payFlow.pay} />
        <ContactSalesBand seats={sub.subscription?.purchasedSeats} />
      </Section.Wrapper>

      {payFlow.dialog}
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

type Opened = "trial" | "subscribe" | "add" | "reduce" | "cancel" | null;

/**
 * The tenant's state (`free`, `trial`, `paid`, `overdue`), its seats, and what can be done next:
 * start the trial or subscribe; add seats now or fewer from the next renewal; cancel.
 */
function PlanCard({
  subscription,
  price,
  onInvoice,
}: {
  subscription: Subscription;
  price: SeatPrice | undefined;
  onInvoice: (invoice: BillingInvoice) => void;
}) {
  const t = useTranslations("billing");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const now = useNow({ updateInterval: 60_000 });
  const me = useMe();
  const [opened, setOpened] = useState<Opened>(null);
  const close = () => setOpened(null);
  const { status } = subscription;
  const trialAvailable = me.data?.trialAvailable ?? false;
  const periodEnd = subscription.currentPeriodEnd ? formatDay(subscription.currentPeriodEnd) : "";
  const trialEnd = subscription.trialEndsAt;
  const used = Math.min(subscription.occupiedSeats, subscription.purchasedSeats);
  const percent = subscription.purchasedSeats
    ? Math.round((used / subscription.purchasedSeats) * 100)
    : 0;

  let timeline: string;
  if (status === "trial" && trialEnd) {
    timeline = t("plan.trialEnds", {
      relative: format.relativeTime(trialEnd, now),
      date: format.dateTime(trialEnd, { dateStyle: "medium" }),
    });
  } else if (status === "overdue") {
    timeline = t("plan.overdue");
  } else if (status === "paid" && subscription.cancelAtPeriodEnd) {
    timeline = t("plan.endsOn", { date: periodEnd });
  } else if (status === "paid" && subscription.locksAt) {
    timeline =
      now >= renewalDueAt(subscription.locksAt)
        ? t("plan.paymentDue", { date: format.dateTime(subscription.locksAt, DATE_TIME) })
        : t("plan.renewalWaiting", { date: periodEnd });
  } else if (status === "paid") {
    timeline = t("plan.renewsOn", { date: periodEnd });
  } else if (trialEnd) {
    timeline = t("plan.trialEnded", { date: format.dateTime(trialEnd, { dateStyle: "medium" }) });
  } else {
    timeline = t("plan.freeBody");
  }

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
                {t(`plan.name.${status}`)}
              </h2>
              <SubscriptionStatusBadge status={status} />
            </div>
            <p
              className={clsx(
                "mt-1.5 text-sm",
                status === "overdue"
                  ? "text-danger-700 dark:text-danger-400 font-medium"
                  : "text-zinc-600 dark:text-zinc-400",
              )}
            >
              {timeline}
            </p>
          </div>

          {price && (
            <div className="sm:text-right">
              <p className="text-xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">
                {status === "paid" || status === "overdue"
                  ? formatMoney(seatsTotal(price, subscription.purchasedSeats), price.currency)
                  : formatMoney(price.seatPrice, price.currency)}
              </p>
              <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
                {status === "paid" || status === "overdue" ? t("perMonth") : t("perSeatMonth")} ·{" "}
                {t("ppnIncluded")}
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
        <Stat label={t("plan.seatsInUse")}>
          {t("plan.seatsOf", {
            used: subscription.occupiedSeats,
            total: subscription.purchasedSeats,
          })}
          <span
            aria-hidden="true"
            className="mt-1.5 block h-1.5 w-full max-w-40 overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10"
          >
            <span
              className={clsx(
                "block h-full rounded-full",
                freeSeats(subscription) === 0 ? "bg-danger-500" : "bg-brand-600 dark:bg-brand-500",
              )}
              style={{ width: `${percent}%` }}
            />
          </span>
        </Stat>
        <Stat label={status === "trial" ? t("plan.trialUntil") : t("plan.nextRenewal")}>
          {status === "trial" && trialEnd
            ? format.dateTime(trialEnd, { dateStyle: "medium" })
            : subscription.currentPeriodEnd && !subscription.cancelAtPeriodEnd
              ? periodEnd
              : "—"}
        </Stat>
        <Stat label={t("plan.billingDay")}>
          {subscription.anchorDay ? t("plan.anchorDay", { day: subscription.anchorDay }) : "—"}
          {subscription.scheduledSeats !== null && (
            <span className="mt-0.5 block text-xs font-normal text-zinc-500 dark:text-zinc-400">
              {t("plan.scheduled", { seats: subscription.scheduledSeats, date: periodEnd })}
            </span>
          )}
        </Stat>
      </dl>

      <Section.Content className="flex flex-col gap-3 border-t border-zinc-200 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
        <div className="flex flex-col gap-3 sm:flex-row">
          {(status === "free" || status === "trial") && (
            <Can>
              {status === "free" && trialAvailable && (
                <Button onClick={() => setOpened("trial")}>
                  <SparklesIcon aria-hidden="true" className="size-5" />
                  {t("actions.startTrial")}
                </Button>
              )}
              <Button
                variant={status === "free" && trialAvailable ? "secondary" : "primary"}
                onClick={() => setOpened("subscribe")}
                disabled={!price}
              >
                <RocketLaunchIcon aria-hidden="true" className="size-5" />
                {t("actions.subscribe")}
              </Button>
            </Can>
          )}
          {status === "paid" && (
            <Can>
              <Button onClick={() => setOpened("add")} disabled={!price}>
                <PlusCircleIcon aria-hidden="true" className="size-5" />
                {t("actions.addSeats")}
              </Button>
              {!subscription.cancelAtPeriodEnd && (
                <Button variant="secondary" onClick={() => setOpened("reduce")}>
                  <MinusCircleIcon aria-hidden="true" className="size-5" />
                  {t("actions.reduceSeats")}
                </Button>
              )}
            </Can>
          )}
          <TextLink href={PRICING_PATH} variant="ghost">
            {t("actions.compare")}
          </TextLink>
        </div>
        {status === "paid" && !subscription.cancelAtPeriodEnd && (
          <Can>
            <Button variant="ghost" size="sm" onClick={() => setOpened("cancel")}>
              {t("cancel.open")}
            </Button>
          </Can>
        )}
      </Section.Content>

      {opened === "trial" && <StartTrialDialog onClose={close} />}
      {opened === "subscribe" && price && (
        <SubscribeDialog
          subscription={subscription}
          price={price}
          onClose={close}
          onInvoice={onInvoice}
        />
      )}
      {opened === "add" && price && (
        <AddSeatsDialog
          subscription={subscription}
          price={price}
          onClose={close}
          onInvoice={onInvoice}
        />
      )}
      {opened === "reduce" && (
        <ScheduleSeatsDialog subscription={subscription} price={price} onClose={close} />
      )}
      <CancelDialog open={opened === "cancel"} periodEnd={periodEnd} onClose={close} />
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

/**
 * Red call-to-action for the newest open invoice, full-bleed like other page banners. A first
 * or seat-addition invoice expires after 24 hours; a renewal is due on its due date.
 */
function OpenInvoiceBanner({
  overdue,
  onPay,
}: {
  overdue: boolean;
  onPay: (invoice: BillingInvoice) => void;
}) {
  const t = useTranslations("billing.openInvoice");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const kind = useInvoiceKind();
  const invoices = useCursorList("/v1/billing/invoices", {
    limit: 10,
    filters: { status: "open" },
  });
  const open = invoices.rows.reduce<BillingInvoice | undefined>(
    (newest, invoice) => (!newest || invoice.date > newest.date ? invoice : newest),
    undefined,
  );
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
          {overdue ? t("overdueTitle") : t("title")}
        </p>
        <p className="text-danger-800 dark:text-danger-300 mt-0.5">
          {t.rich(open.expiresAt ? "bodyExpires" : "body", {
            kind: kind(open.kind),
            number: open.number,
            amount: formatMoney(open.amountDue.amount, open.amountDue.currency),
            date: open.expiresAt ? format.dateTime(open.expiresAt, DATE_TIME) : "",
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

/**
 * After a credit top-up Xendit sends the person back with `?topup=success|cancelled`. The
 * redirect isn't proof of payment: the balance moves when the webhook arrives, so refresh it for
 * a while and say so.
 */
function TopUpReturn() {
  const t = useTranslations("billing.credit");
  const router = useRouter();
  const queryClient = useQueryClient();
  const topup = useSearchParams().get("topup");
  const [shown] = useState(topup);

  useEffect(() => {
    if (!topup) return;
    router.replace(BILLING_PATH, { scroll: false });
  }, [topup, router]);

  useEffect(() => {
    if (shown !== "success") return;
    const refresh = () => queryClient.invalidateQueries({ queryKey: CREDIT_KEY });
    const timer = setInterval(refresh, 3_000);
    const stop = setTimeout(() => clearInterval(timer), 60_000);
    return () => {
      clearInterval(timer);
      clearTimeout(stop);
    };
  }, [shown, queryClient]);

  if (shown === "success") return <Alert tone="info">{t("returnSuccess")}</Alert>;
  if (shown === "cancelled") return <Alert tone="info">{t("returnCancelled")}</Alert>;
  return null;
}

/** GET /v1/billing/credit and its refunds: the prepaid balance, applied first to every invoice. */
function CreditCard({
  subscription,
  price,
}: {
  subscription: Subscription;
  price: SeatPrice | undefined;
}) {
  const t = useTranslations("billing.credit");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const credit = useCreditBalance();
  const refunds = useCursorList("/v1/billing/credit/refunds", { limit: 5 });
  const pendingRefund = refunds.rows.find((refund) => refund.status === "pending");
  const [topUp, setTopUp] = useState(false);
  const [refunding, setRefunding] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const balance = credit.balance;
  const hasBalance = Boolean(balance && new Decimal(balance.amount).gt(0));

  return (
    <Section title={t("title")} subtitle={t("description")}>
      <Section.Content className="flex flex-col gap-3 pt-0 sm:flex-row sm:items-end sm:justify-between">
        <div>
          {credit.isPending ? (
            <div
              aria-busy="true"
              className="h-7 w-32 animate-pulse rounded bg-zinc-200 dark:bg-white/10"
            />
          ) : credit.isError ? (
            <QueryError error={credit.error} onRetry={() => credit.refetch()} />
          ) : (
            <p className="text-xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">
              {balance ? formatMoney(balance.amount, balance.currency) : "—"}
            </p>
          )}
          {pendingRefund && (
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {t("refundPending", {
                amount: formatMoney(pendingRefund.amount.amount, pendingRefund.amount.currency),
                date: format.dateTime(pendingRefund.requestedAt, { dateStyle: "medium" }),
              })}
            </p>
          )}
        </div>
        <div className="flex gap-3">
          <Can>
            {hasBalance && !pendingRefund && (
              <Button variant="ghost" onClick={() => setRefunding(true)}>
                <ArrowUturnLeftIcon aria-hidden="true" className="size-5" />
                {t("refund")}
              </Button>
            )}
            <Button variant="secondary" onClick={() => setTopUp(true)}>
              <WalletIcon aria-hidden="true" className="size-5" />
              {t("topUp")}
            </Button>
          </Can>
        </div>
      </Section.Content>

      {topUp && (
        <TopUpDialog
          price={price}
          seats={subscription.status === "paid" ? subscription.purchasedSeats : 0}
          onClose={() => setTopUp(false)}
        />
      )}
      <ConfirmDialog
        open={refunding}
        onClose={() => setRefunding(false)}
        title={t("refundTitle")}
        description={t("refundBody", {
          amount: balance ? formatMoney(balance.amount, balance.currency) : "",
        })}
        confirmLabel={t("refundSubmit")}
        onConfirm={async () => {
          const result = await refundCredit(idempotencyKey);
          if (!result.ok) {
            if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
            toast.error(errorMessage(result));
            if (result.code === "credit_empty" || result.code === "refund_pending") {
              await invalidateBilling(queryClient);
              return true;
            }
            return false;
          }
          setIdempotencyKey(newIdempotencyKey());
          await Promise.all([
            invalidateBilling(queryClient),
            queryClient.invalidateQueries({ queryKey: ["get", "/v1/billing/credit/refunds"] }),
            queryClient.invalidateQueries({ queryKey: ["get", "/v1/billing/credit/ledger"] }),
          ]);
          toast.success(t("refundRequested"));
          return true;
        }}
      />
    </Section>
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
                      t("expires", {
                        date: format.dateTime(method.expiresAt, { dateStyle: "medium" }),
                      }),
                    method.lastUsedAt
                      ? t("lastUsed", {
                          date: format.dateTime(method.lastUsedAt, { dateStyle: "medium" }),
                        })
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
          <Tab className={tabClass}>{t("credit")}</Tab>
        </TabList>
        <TabPanels>
          <TabPanel className="focus:outline-none">
            <InvoicesTable onPay={onPay} />
          </TabPanel>
          <TabPanel className="focus:outline-none">
            <PaymentsTable />
          </TabPanel>
          <TabPanel className="focus:outline-none">
            <CreditTable />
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
  const kind = useInvoiceKind();
  const invoices = useCursorList("/v1/billing/invoices", { limit: PAGE_SIZE });
  const canManage = useCanManage();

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
          {/* Below `lg` the kind and date columns are hidden; show them under the number. */}
          <p className="text-xs text-zinc-500 lg:hidden dark:text-zinc-400">
            {kind(invoice.kind)} · {format.dateTime(invoice.date, { dateStyle: "medium" })}
          </p>
        </div>
      ),
    },
    {
      id: "kind",
      header: t("history.kind"),
      hideBelow: "lg",
      cell: (invoice) => (
        <span className="whitespace-nowrap text-zinc-600 dark:text-zinc-300">
          {kind(invoice.kind)}
        </span>
      ),
    },
    {
      id: "date",
      header: t("history.date"),
      hideBelow: "lg",
      cell: (invoice) => (
        <span className="whitespace-nowrap text-zinc-500 dark:text-zinc-400">
          {format.dateTime(invoice.date, { dateStyle: "medium" })}
        </span>
      ),
    },
    {
      id: "amount",
      header: t("history.amount"),
      align: "right",
      cell: (invoice) => (
        <span className="font-medium whitespace-nowrap text-zinc-900 tabular-nums dark:text-white">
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
          {invoice.status === "open" && canManage && (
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
          <span className="whitespace-nowrap text-zinc-900 dark:text-white">
            {format.dateTime(payment.paidAt ?? payment.createdAt, DATE_TIME)}
          </span>
          {/* Below `lg` the purpose and method columns are hidden; show them under the date. */}
          <p className="text-xs text-zinc-500 lg:hidden dark:text-zinc-400">
            {t(`history.purpose.${payment.purpose}`)} · <PaymentMethodLabel payment={payment} />
          </p>
        </div>
      ),
    },
    {
      id: "purpose",
      header: t("history.for"),
      hideBelow: "lg",
      cell: (payment) => (
        <span className="whitespace-nowrap text-zinc-600 dark:text-zinc-300">
          {t(`history.purpose.${payment.purpose}`)}
        </span>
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
        <span className="font-medium whitespace-nowrap text-zinc-900 tabular-nums dark:text-white">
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
      cell: (payment) =>
        payment.invoiceId ? (
          <TextLink
            href={`${BILLING_PATH}/invoices/${encodeURIComponent(payment.invoiceId)}`}
            className="text-sm font-medium whitespace-nowrap"
          >
            {t("history.viewInvoice")}
          </TextLink>
        ) : null,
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

/** GET /v1/billing/credit/ledger: every movement, newest first; the balance is their sum. */
function CreditTable() {
  const t = useTranslations("billing");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const entryType = useCreditEntryType();
  const entries = useCursorList("/v1/billing/credit/ledger", { limit: PAGE_SIZE });

  const columns: Column<CreditEntry>[] = [
    {
      id: "date",
      header: t("history.date"),
      cell: (entry) => (
        <div>
          <span className="whitespace-nowrap text-zinc-900 dark:text-white">
            {format.dateTime(entry.createdAt, DATE_TIME)}
          </span>
          <p className="text-xs text-zinc-500 lg:hidden dark:text-zinc-400">
            {entryType(entry.type)}
          </p>
        </div>
      ),
    },
    {
      id: "type",
      header: t("history.movement"),
      hideBelow: "lg",
      cell: (entry) => (
        <span className="whitespace-nowrap text-zinc-600 dark:text-zinc-300">
          {entryType(entry.type)}
        </span>
      ),
    },
    {
      id: "amount",
      header: t("history.amount"),
      align: "right",
      cell: (entry) => (
        <span
          className={clsx(
            "font-medium whitespace-nowrap tabular-nums",
            new Decimal(entry.amount.amount).gte(0)
              ? "text-accent-700 dark:text-accent-400"
              : "text-zinc-900 dark:text-white",
          )}
        >
          {new Decimal(entry.amount.amount).gt(0) && "+"}
          {formatMoney(entry.amount.amount, entry.amount.currency)}
        </span>
      ),
    },
    {
      id: "balance",
      header: t("history.balanceAfter"),
      align: "right",
      hideBelow: "md",
      cell: (entry) => (
        <span className="whitespace-nowrap text-zinc-600 tabular-nums dark:text-zinc-300">
          {formatMoney(entry.balanceAfter.amount, entry.balanceAfter.currency)}
        </span>
      ),
    },
    {
      id: "link",
      header: t("history.invoice"),
      srOnly: true,
      align: "right",
      hideBelow: "sm",
      cell: (entry) =>
        entry.invoiceId ? (
          <TextLink
            href={`${BILLING_PATH}/invoices/${encodeURIComponent(entry.invoiceId)}`}
            className="text-sm font-medium whitespace-nowrap"
          >
            {t("history.viewInvoice")}
          </TextLink>
        ) : null,
    },
  ];

  return (
    <DataTable
      list={entries}
      columns={columns}
      rowKey={(entry) => entry.id}
      empty={
        <EmptyState
          icon={WalletIcon}
          title={t("history.noCredit")}
          description={t("history.noCreditBody")}
        />
      }
    />
  );
}
