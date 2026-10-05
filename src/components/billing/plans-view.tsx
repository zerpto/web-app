"use client";

import { ArrowRightIcon, CheckIcon } from "@heroicons/react/20/solid";
import { ArrowsRightLeftIcon, RocketLaunchIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Card, PageHeader, QueryError } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { StepperField } from "@/components/ui/stepper-field";
import {
  type BillingCycle,
  findOpenInvoice,
  subscribe,
  updateSubscription,
} from "@/lib/api/billing-api";
import { useFormatMoney } from "@/lib/format";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { estimateTotal, maxAnnualSavings, priceFor } from "@/lib/billing";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { PayInvoiceDialog } from "./pay-invoice-dialog";
import {
  BackToBilling,
  BILLING_PATH,
  type BillingInvoice,
  INVOICES_KEY,
  type Plan,
  planName,
  SUBSCRIPTION_KEY,
  type Subscription,
  usePlans,
  useSubscription,
} from "./shared";

/** Settings › Billing › Plans: compare plans, subscribe or switch. */
export function PlansView() {
  const t = useTranslations("billing");
  const sub = useSubscription();
  const plansQuery = usePlans();
  const { plans } = plansQuery;
  const current = sub.canSubscribe ? undefined : sub.subscription;
  const [cycleChoice, setCycle] = useState<BillingCycle | null>(null);
  const cycle = cycleChoice ?? current?.billing_cycle ?? "monthly";
  const [selected, setSelected] = useState<Plan | null>(null);
  const [paying, setPaying] = useState<BillingInvoice | null>(null);
  const savings = maxAnnualSavings(plans);
  const ready = !sub.isPending && !sub.failed;

  return (
    <div className="space-y-8">
      <BackToBilling />
      <PageHeader title={t("plans.title")} description={t("plans.description")} />

      <div className="flex justify-center">
        <SegmentedControl
          label={t("plan.cycle")}
          value={cycle}
          onChange={setCycle}
          options={[
            { value: "monthly", label: t("cycles.monthly") },
            {
              value: "annual",
              label: t("cycles.annual"),
              badge: savings > 0 ? t("plans.save", { percent: savings }) : undefined,
            },
          ]}
        />
      </div>

      {plansQuery.isPending ? (
        <div className="grid gap-6 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5" />
          ))}
        </div>
      ) : plansQuery.isError ? (
        <Card>
          <QueryError error={plansQuery.error} onRetry={() => plansQuery.refetch()} />
        </Card>
      ) : (
        <div
          className={clsx(
            "grid gap-6",
            plans.length >= 3 ? "md:grid-cols-3" : plans.length === 2 && "md:grid-cols-2",
          )}
        >
          {plans.map((plan, index) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              cycle={cycle}
              current={current}
              currentIndex={plans.findIndex((p) => p.id === current?.plan)}
              index={index}
              disabled={!ready}
              onSelect={() => setSelected(plan)}
            />
          ))}
        </div>
      )}

      <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">{t("plans.footnote")}</p>

      {selected && current && (
        <ChangePlanDialog
          plans={plans}
          plan={selected}
          cycle={cycle}
          subscription={current}
          onClose={() => setSelected(null)}
        />
      )}
      {selected && !current && (
        <SubscribeDialog
          plan={selected}
          cycle={cycle}
          onClose={() => setSelected(null)}
          onSubscribed={(invoice) => {
            setSelected(null);
            setPaying(invoice);
          }}
        />
      )}
      <PayInvoiceDialog key={paying?.id} invoice={paying} onClose={() => setPaying(null)} />
    </div>
  );
}

function PlanCard({
  plan,
  cycle,
  current,
  currentIndex,
  index,
  disabled,
  onSelect,
}: {
  plan: Plan;
  cycle: BillingCycle;
  current: Subscription | undefined;
  currentIndex: number;
  index: number;
  disabled: boolean;
  onSelect: () => void;
}) {
  const t = useTranslations("billing");
  const formatMoney = useFormatMoney();
  const price = priceFor(plan, cycle);
  const isCurrentPlan = current?.plan === plan.id;
  const isCurrent = isCurrentPlan && (current.billing_cycle ?? "monthly") === cycle;

  let action: { label: string; primary: boolean };
  if (!current) action = { label: t("plans.choose", { name: plan.name }), primary: true };
  else if (isCurrent) action = { label: t("plans.currentPlan"), primary: false };
  else if (isCurrentPlan) action = { label: t("plans.switchCycle", { cycle }), primary: true };
  else if (index > currentIndex) action = { label: t("plans.upgrade", { name: plan.name }), primary: true };
  else action = { label: t("plans.downgrade", { name: plan.name }), primary: false };

  return (
    <div
      className={clsx(
        "relative flex flex-col rounded-2xl bg-white p-6 transition dark:bg-white/5",
        isCurrentPlan
          ? "shadow-xl ring-2 shadow-brand-600/10 ring-brand-600 dark:ring-brand-500"
          : "ring-1 ring-zinc-200 hover:shadow-lg hover:shadow-zinc-900/5 dark:ring-white/10",
      )}
    >
      {isCurrentPlan && (
        <span className="absolute -top-3 left-6 rounded-full bg-brand-600 px-3 py-1 text-xs font-semibold text-white shadow-sm">
          {t("plans.currentPlan")}
        </span>
      )}
      <h3 className="text-lg font-semibold text-zinc-900 dark:text-white">{plan.name}</h3>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        {t("plans.includes", { count: plan.included_seats })}
      </p>

      {price ? (
        <>
          {/* Unit always on its own line, so long IDR prices don't push cards out of line. */}
          <p className="mt-6 text-3xl font-semibold tracking-tight whitespace-nowrap text-zinc-900 tabular-nums xl:text-4xl dark:text-white">
            {formatMoney(price.base_price.amount, price.base_price.currency)}
          </p>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {cycle === "annual"
              ? `${t("per.annual")} · ${t("plans.perMonthEquivalent", {
                  price: formatMoney(
                    Math.round(Number(price.base_price.amount) / 12),
                    price.base_price.currency,
                  ),
                })}`
              : t("per.monthly")}
          </p>

          <ul className="mt-6 space-y-3 text-sm text-zinc-700 dark:text-zinc-300">
            <Feature>{t("plans.featureSeats", { count: plan.included_seats })}</Feature>
            <Feature>
              {t("plans.featureExtraSeat", {
                price: formatMoney(price.extra_seat_price.amount, price.extra_seat_price.currency),
                cycle: t(`per.${cycle}`),
              })}
            </Feature>
          </ul>
        </>
      ) : (
        <p className="mt-6 text-sm text-zinc-500 dark:text-zinc-400">
          {t("plans.unavailable", { cycle })}
        </p>
      )}

      <div className="mt-auto pt-8">
        <Button
          variant={action.primary ? "primary" : "secondary"}
          className="w-full"
          disabled={disabled || isCurrent || !price}
          onClick={onSelect}
        >
          {action.label}
        </Button>
      </div>
    </div>
  );
}

function Feature({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <CheckIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent-600 dark:text-accent-400" />
      {children}
    </li>
  );
}

/** POST /v1/billing/subscription, then hands the first invoice to the payment step. */
function SubscribeDialog({
  plan,
  cycle,
  onClose,
  onSubscribed,
}: {
  plan: Plan;
  cycle: BillingCycle;
  onClose: () => void;
  onSubscribed: (invoice: BillingInvoice) => void;
}) {
  const t = useTranslations("billing");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const formatMoney = useFormatMoney();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [seats, setSeats] = useState(plan.included_seats);
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const price = priceFor(plan, cycle);
  const estimate = price ? estimateTotal(plan, price, seats) : null;

  function changeSeats(next: number) {
    setSeats(next);
    setIdempotencyKey(newIdempotencyKey()); // Different body, different request.
  }

  async function submit() {
    setPending(true);
    setError(null);
    // At the included count, let the API default to the number of active users if that's higher.
    const result = await subscribe(
      { plan: plan.id, billingCycle: cycle, seats: seats > plan.included_seats ? seats : undefined },
      idempotencyKey,
    );

    if (!result.ok) {
      setPending(false);
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      if (result.code === "subscription_exists") {
        toast.info(errorMessage(result));
        await queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_KEY });
        onClose();
        return;
      }
      setError(errorMessage(result));
      return;
    }

    await Promise.all([
      queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_KEY }),
      queryClient.invalidateQueries({ queryKey: INVOICES_KEY }),
    ]);
    const invoice = await findOpenInvoice();
    setPending(false);
    toast.success(t("subscribe.done", { name: plan.name }));
    if (invoice) onSubscribed(invoice);
    else router.push(BILLING_PATH);
  }

  return (
    <Dialog
      open
      onClose={pending ? () => {} : onClose}
      icon={RocketLaunchIcon}
      title={t("subscribe.title", { name: plan.name })}
      description={t("subscribe.description")}
    >
      <div className="space-y-6">
        {error && <Alert>{error}</Alert>}

        <dl className="divide-y divide-zinc-200 rounded-xl ring-1 ring-zinc-200 ring-inset dark:divide-white/10 dark:ring-white/10">
          <SummaryRow label={t("subscribe.plan")}>{plan.name}</SummaryRow>
          <SummaryRow label={t("plan.cycle")}>{t(`cycles.${cycle}`)}</SummaryRow>
        </dl>

        <StepperField
          label={t("manage.seats")}
          value={seats}
          onChange={changeSeats}
          min={plan.included_seats}
          hint={t("subscribe.seatsHint", { included: plan.included_seats })}
        />

        {estimate && (
          <div className="flex items-baseline justify-between rounded-xl bg-zinc-50 px-4 py-3 ring-1 ring-zinc-200 ring-inset dark:bg-white/5 dark:ring-white/10">
            <span className="text-sm text-zinc-600 dark:text-zinc-400">
              {t("subscribe.estimate")}
              {estimate.extraSeats > 0 && (
                <span className="block text-xs text-zinc-500">
                  {t("subscribe.extraSeats", { count: estimate.extraSeats })}
                </span>
              )}
            </span>
            <span className="text-right">
              <span className="block text-xl font-semibold text-zinc-900 tabular-nums dark:text-white">
                {formatMoney(estimate.total, estimate.currency)}
              </span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                {t(`per.${cycle}`)} · {t("plan.beforeTax")}
              </span>
            </span>
          </div>
        )}

        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            {tc("cancel")}
          </Button>
          <Button onClick={submit} loading={pending}>
            {pending ? t("subscribe.submitting") : t("subscribe.submit")}
            {!pending && <ArrowRightIcon aria-hidden="true" className="size-4" />}
          </Button>
        </DialogActions>
      </div>
    </Dialog>
  );
}

/** PATCH /v1/billing/subscription with `plan` and/or `billing_cycle`. */
function ChangePlanDialog({
  plans,
  plan,
  cycle,
  subscription,
  onClose,
}: {
  plans: Plan[];
  plan: Plan;
  cycle: BillingCycle;
  subscription: Subscription;
  onClose: () => void;
}) {
  const t = useTranslations("billing");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const formatMoney = useFormatMoney();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fromCycle = subscription.billing_cycle ?? "monthly";
  const fromPlan = plans.find((p) => p.id === subscription.plan);
  const fromPrice = fromPlan && priceFor(fromPlan, fromCycle);
  const toPrice = priceFor(plan, cycle);
  const from = fromPlan && fromPrice ? estimateTotal(fromPlan, fromPrice, subscription.seats) : null;
  const to = toPrice ? estimateTotal(plan, toPrice, Math.max(subscription.seats, plan.included_seats)) : null;

  async function submit() {
    setPending(true);
    setError(null);
    const result = await updateSubscription({
      ...(plan.id !== subscription.plan && { plan: plan.id as Subscription["plan"] }),
      ...(cycle !== fromCycle && { billing_cycle: cycle }),
    });
    setPending(false);

    if (!result.ok) {
      setError(errorMessage(result));
      return;
    }
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_KEY }),
      queryClient.invalidateQueries({ queryKey: INVOICES_KEY }),
    ]);
    toast.success(t("change.done", { name: plan.name }));
    router.push(BILLING_PATH);
  }

  return (
    <Dialog
      open
      onClose={pending ? () => {} : onClose}
      icon={ArrowsRightLeftIcon}
      title={t("change.title")}
      description={t("change.description")}
    >
      <div className="space-y-6">
        {error && <Alert>{error}</Alert>}

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <PlanChip
            label={t("change.from")}
            name={planName(plans, subscription.plan)}
            cycle={t(`cycles.${fromCycle}`)}
            price={from && `${formatMoney(from.total, from.currency)} ${t(`per.${fromCycle}`)}`}
          />
          <ArrowRightIcon aria-hidden="true" className="size-5 text-zinc-400" />
          <PlanChip
            highlight
            label={t("change.to")}
            name={plan.name}
            cycle={t(`cycles.${cycle}`)}
            price={to && `${formatMoney(to.total, to.currency)} ${t(`per.${cycle}`)}`}
          />
        </div>

        <p className="text-sm text-zinc-600 dark:text-zinc-400">{t("change.note")}</p>

        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            {tc("cancel")}
          </Button>
          <Button onClick={submit} loading={pending}>
            {pending ? tc("saving") : t("change.submit")}
          </Button>
        </DialogActions>
      </div>
    </Dialog>
  );
}

function PlanChip({
  label,
  name,
  cycle,
  price,
  highlight,
}: {
  label: string;
  name: string;
  cycle: string;
  price: string | null;
  highlight?: boolean;
}) {
  return (
    <div
      className={clsx(
        "rounded-xl p-3 ring-1 ring-inset",
        highlight
          ? "bg-brand-50/60 ring-brand-200 dark:bg-brand-500/10 dark:ring-brand-500/30"
          : "bg-zinc-50 ring-zinc-200 dark:bg-white/5 dark:ring-white/10",
      )}
    >
      <p className="text-xs text-zinc-500 dark:text-zinc-400">{label}</p>
      <p className="mt-0.5 font-semibold text-zinc-900 dark:text-white">{name}</p>
      <p className="text-xs text-zinc-600 dark:text-zinc-300">{cycle}</p>
      {price && <p className="mt-1 text-xs font-medium text-zinc-900 tabular-nums dark:text-white">{price}</p>}
    </div>
  );
}

function SummaryRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between px-4 py-3 text-sm">
      <dt className="text-zinc-500 dark:text-zinc-400">{label}</dt>
      <dd className="font-medium text-zinc-900 dark:text-white">{children}</dd>
    </div>
  );
}
