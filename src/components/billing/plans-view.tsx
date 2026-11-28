"use client";

import { CheckIcon, MinusIcon } from "@heroicons/react/20/solid";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Can } from "@/components/ui/can";
import { Section, detailStyles } from "@/components/ui/detail";
import { PageContainer, PageHeader, QueryError, TableSkeleton } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { useCrumbs } from "@/lib/breadcrumbs";
import { ratePercent, useFormatMoney } from "@/lib/format";
import { TRIAL_DAYS, TRIAL_SEATS } from "@/lib/billing";
import {
  BILLING_PATH,
  type SeatPrice,
  type Subscription,
  useFeatures,
  useMe,
  useSeatPrice,
  useSubscription,
} from "./shared";
import {
  AddSeatsDialog,
  StartTrialDialog,
  SubscribeDialog,
  usePayFlow,
} from "./subscription-dialogs";
import { BusinessCard } from "./contact-sales";

/**
 * Settings › Billing › Pricing: the seat price (GET /v1/billing/pricing), the free trial, and which
 * features are basic or paid (GET /v1/billing/features). Starts the trial, a subscription, or more seats.
 */
export function PlansView() {
  const t = useTranslations("billing.pricing");
  const c = useCrumbs();
  const sub = useSubscription();
  const seatPrice = useSeatPrice();
  const me = useMe();
  const payFlow = usePayFlow();
  const [opened, setOpened] = useState<"trial" | "subscribe" | "add" | null>(null);
  const close = () => setOpened(null);
  const { subscription } = sub;
  const { price } = seatPrice;
  const ready = Boolean(subscription && price && me.data);

  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        description={t("description")}
        crumbs={[...c.nav("/settings/billing"), { label: t("title") }]}
      />

      <Section.Wrapper>
        <Section>
          <Section.Content className="py-5">
            {seatPrice.isPending || sub.isPending ? (
              <div className="grid gap-4 md:grid-cols-2">
                {[0, 1].map((i) => (
                  <div
                    key={i}
                    aria-busy="true"
                    className="h-72 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
                  />
                ))}
              </div>
            ) : seatPrice.isError || !price ? (
              <QueryError error={seatPrice.error} onRetry={() => seatPrice.refetch()} />
            ) : sub.isError ? (
              <QueryError error={sub.error} onRetry={() => sub.refetch()} />
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                <TrialCard
                  subscription={subscription}
                  trialAvailable={me.data?.trialAvailable ?? false}
                  disabled={!ready}
                  onStart={() => setOpened("trial")}
                />
                <SeatCard
                  price={price}
                  subscription={subscription}
                  disabled={!ready}
                  onSubscribe={() => setOpened("subscribe")}
                  onAddSeats={() => setOpened("add")}
                />
                <BusinessCard className="md:col-span-2" />
              </div>
            )}
          </Section.Content>
          <Section.Content className="border-t border-zinc-200 text-xs text-zinc-500 dark:border-white/10 dark:text-zinc-400">
            {t("footnote")}
          </Section.Content>
        </Section>

        <FeaturesTable />
      </Section.Wrapper>

      {opened === "trial" && <StartTrialDialog onClose={close} />}
      {opened === "subscribe" && subscription && price && (
        <SubscribeDialog
          subscription={subscription}
          price={price}
          onClose={close}
          onInvoice={payFlow.pay}
        />
      )}
      {opened === "add" && subscription && price && (
        <AddSeatsDialog
          subscription={subscription}
          price={price}
          onClose={close}
          onInvoice={payFlow.pay}
        />
      )}
      {payFlow.dialog}
    </PageContainer>
  );
}

function PricingCard({
  highlight,
  title,
  subtitle,
  price,
  unit,
  points,
  action,
}: {
  highlight?: boolean;
  title: string;
  subtitle: string;
  price: string;
  unit: string;
  points: string[];
  action: React.ReactNode;
}) {
  return (
    <div
      className={clsx(
        "relative flex flex-col rounded-2xl bg-white p-5 dark:bg-white/5",
        highlight
          ? "shadow-brand-600/10 ring-brand-600 dark:ring-brand-500 shadow-lg ring-2"
          : "shadow-md ring-1 shadow-zinc-900/5 ring-zinc-200 dark:shadow-none dark:ring-white/10",
      )}
    >
      <h3 className="text-lg font-semibold text-zinc-900 dark:text-white">{title}</h3>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{subtitle}</p>
      <p className="mt-4 text-2xl font-semibold tracking-tight whitespace-nowrap text-zinc-900 tabular-nums xl:text-3xl dark:text-white">
        {price}
      </p>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{unit}</p>
      <ul className="mt-4 space-y-2.5 text-sm text-zinc-700 dark:text-zinc-300">
        {points.map((point) => (
          <li key={point} className="flex gap-3">
            <CheckIcon
              aria-hidden="true"
              className="text-accent-600 dark:text-accent-400 mt-0.5 size-4 shrink-0"
            />
            {point}
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-6">{action}</div>
    </div>
  );
}

function TrialCard({
  subscription,
  trialAvailable,
  disabled,
  onStart,
}: {
  subscription: Subscription | undefined;
  trialAvailable: boolean;
  disabled: boolean;
  onStart: () => void;
}) {
  const t = useTranslations("billing.pricing");
  const status = subscription?.status;
  // Why the trial can't be started here, if it can't.
  const blocked =
    status === "trial"
      ? t("trialActive")
      : status === "paid" || status === "overdue"
        ? t("trialSubscribed")
        : !trialAvailable
          ? t("trialUsed")
          : null;

  return (
    <PricingCard
      highlight={status === "free" && trialAvailable}
      title={t("trialTitle")}
      subtitle={t("trialSubtitle", { days: TRIAL_DAYS })}
      price={t("free")}
      unit={t("trialUnit", { days: TRIAL_DAYS })}
      points={[
        t("trialPointFeatures"),
        t("trialPointSeats", { seats: TRIAL_SEATS }),
        t("trialPointNoCard"),
        t("trialPointEnd"),
      ]}
      action={
        blocked ? (
          <p className="rounded-lg bg-zinc-50 px-3 py-2 text-center text-sm text-zinc-600 ring-1 ring-zinc-200 ring-inset dark:bg-white/5 dark:text-zinc-400 dark:ring-white/10">
            {blocked}
          </p>
        ) : (
          <Can>
            <Button className="w-full" disabled={disabled} onClick={onStart}>
              {t("startTrial")}
            </Button>
          </Can>
        )
      }
    />
  );
}

function SeatCard({
  price,
  subscription,
  disabled,
  onSubscribe,
  onAddSeats,
}: {
  price: SeatPrice;
  subscription: Subscription | undefined;
  disabled: boolean;
  onSubscribe: () => void;
  onAddSeats: () => void;
}) {
  const t = useTranslations("billing.pricing");
  const tb = useTranslations("billing");
  const formatMoney = useFormatMoney();
  const status = subscription?.status;

  return (
    <PricingCard
      highlight={status !== "free"}
      title={t("seatTitle")}
      subtitle={t("seatSubtitle")}
      price={formatMoney(price.seatPrice, price.currency)}
      unit={`${tb("perSeatMonth")} · ${tb("ppnIncluded")}`}
      points={[
        t("seatPointFeatures"),
        t("seatPointPayFirst"),
        t("seatPointAdd"),
        t("seatPointCredit"),
        t("seatPointTax", {
          base: formatMoney(price.basePrice, price.currency),
          tax: formatMoney(price.taxAmount, price.currency),
          rate: ratePercent(price.taxRate).toString(),
        }),
      ]}
      action={
        status === "paid" ? (
          <Can>
            <Button variant="secondary" className="w-full" disabled={disabled} onClick={onAddSeats}>
              {tb("actions.addSeats")}
            </Button>
          </Can>
        ) : status === "overdue" ? (
          <TextLink href={BILLING_PATH} variant="primary" className="w-full">
            {t("payOverdue")}
          </TextLink>
        ) : (
          <Can>
            <Button
              variant={status === "trial" ? "primary" : "secondary"}
              className="w-full"
              disabled={disabled}
              onClick={onSubscribe}
            >
              {tb("actions.subscribe")}
            </Button>
          </Can>
        )
      }
    />
  );
}

/** GET /v1/billing/features: free features work on the free plan; paid ones need the trial or a payment. */
function FeaturesTable() {
  const t = useTranslations("billing.pricing");
  const { features, isPending, isError, error, refetch } = useFeatures();
  const sorted = [...features].sort((a, b) =>
    a.minimumPlan === b.minimumPlan
      ? a.name.localeCompare(b.name)
      : a.minimumPlan === "free"
        ? -1
        : 1,
  );

  return (
    <Section title={t("featuresTitle")} subtitle={t("featuresDescription")}>
      {isPending ? (
        <TableSkeleton rows={4} />
      ) : isError ? (
        <QueryError error={error} onRetry={() => refetch()} />
      ) : (
        <div className="overflow-x-auto border-t border-zinc-200 dark:border-white/10">
          <table className="min-w-full text-[13px]">
            <thead className="bg-zinc-50 text-left text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
              <tr>
                <th scope="col" className={clsx(detailStyles.th, "pl-(--row-start)")}>
                  {t("feature")}
                </th>
                <th scope="col" className={clsx(detailStyles.th, "w-28 text-center")}>
                  {t("freePlan")}
                </th>
                <th scope="col" className={clsx(detailStyles.th, "w-28 text-center")}>
                  {t("trialAndPaid")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
              {sorted.map((feature) => (
                <tr key={feature.key}>
                  <td className={clsx(detailStyles.td, "pl-(--row-start)")}>
                    <p className="font-medium text-zinc-900 dark:text-white">{feature.name}</p>
                    {feature.description && (
                      <p className="max-w-xl truncate text-xs text-zinc-500 dark:text-zinc-400">
                        {feature.description}
                      </p>
                    )}
                  </td>
                  <td className={clsx(detailStyles.td, "text-center")}>
                    <Mark on={feature.minimumPlan === "free"} />
                  </td>
                  <td className={clsx(detailStyles.td, "text-center")}>
                    <Mark on />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

function Mark({ on }: { on?: boolean }) {
  const t = useTranslations("billing.pricing");
  return on ? (
    <CheckIcon
      role="img"
      aria-label={t("included")}
      className="text-accent-600 dark:text-accent-400 mx-auto size-4"
    />
  ) : (
    <MinusIcon
      role="img"
      aria-label={t("notIncluded")}
      className="mx-auto size-4 text-zinc-300 dark:text-zinc-600"
    />
  );
}
