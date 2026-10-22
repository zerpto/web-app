"use client";

import { CheckIcon } from "@heroicons/react/20/solid";
import { BoltIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Card, QueryError } from "@/components/ui/page";
import { changeApiPlan } from "@/lib/api/billing-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { type ApiPlan, useApiPlans, useUsageSummary } from "@/lib/usage";

/** Quota tiers: compare them and switch. Upgrades apply now, downgrades at the end of the period. */
export function ApiPlans() {
  const t = useTranslations("apiPlans");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const { plans, current, isPending, isError, error, refetch } = useApiPlans();
  const [target, setTarget] = useState<ApiPlan | null>(null);

  if (isPending) {
    return (
      <div aria-busy="true" className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-72 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5" />
        ))}
      </div>
    );
  }
  if (isError) {
    return (
      <Card>
        <QueryError error={error} onRetry={() => refetch()} />
      </Card>
    );
  }

  const sorted = [...plans].sort((a, b) => a.monthlyQuota - b.monthlyQuota);

  return (
    <div className="space-y-6">
      <p className="text-sm text-zinc-600 dark:text-zinc-400">{t("intro")}</p>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {sorted.map((plan) => {
          const isCurrent = Boolean(plan.isCurrent);
          const upgrade = current ? plan.monthlyQuota > current.monthlyQuota : true;
          return (
            <Card
              key={plan.id}
              className={clsx(
                "flex flex-col p-6",
                isCurrent && "ring-brand-500 dark:ring-brand-500/70 ring-2",
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-zinc-900 dark:text-white">
                  {plan.name}
                </h3>
                {isCurrent && <Badge tone="brand">{t("current")}</Badge>}
              </div>
              <p className="mt-4 text-3xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">
                {formatMoney(plan.price.amount, plan.price.currency)}
                <span className="ml-1 text-sm font-normal text-zinc-500 dark:text-zinc-400">
                  {t("perMonth")}
                </span>
              </p>
              <ul className="mt-5 flex-1 space-y-2.5 text-sm text-zinc-700 dark:text-zinc-300">
                <Feature>{t("quota", { count: format.number(plan.monthlyQuota) })}</Feature>
                <Feature>
                  {t("overage", {
                    amount: formatMoney(
                      plan.overagePricePer1000.amount,
                      plan.overagePricePer1000.currency,
                    ),
                  })}
                </Feature>
                {plan.rateLimitPerMinute !== undefined && (
                  <Feature>{t("rate", { count: format.number(plan.rateLimitPerMinute) })}</Feature>
                )}
              </ul>
              <Button
                className="mt-6"
                variant={isCurrent ? "secondary" : upgrade ? "primary" : "secondary"}
                disabled={isCurrent}
                onClick={() => setTarget(plan)}
              >
                {isCurrent ? t("currentPlan") : upgrade ? t("upgrade") : t("downgrade")}
              </Button>
            </Card>
          );
        })}
      </div>
      {target && (
        <ChangePlanDialog plan={target} current={current} onClose={() => setTarget(null)} />
      )}
    </div>
  );
}

function Feature({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2.5">
      <CheckIcon
        aria-hidden="true"
        className="text-accent-600 dark:text-accent-400 mt-0.5 size-4 shrink-0"
      />
      <span>{children}</span>
    </li>
  );
}

function ChangePlanDialog({
  plan,
  current,
  onClose,
}: {
  plan: ApiPlan;
  current: ApiPlan | undefined;
  onClose: () => void;
}) {
  const t = useTranslations("apiPlans");
  const tc = useTranslations("common");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const usage = useUsageSummary("key");
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; code: string } | null>(null);
  const upgrade = current ? plan.monthlyQuota > current.monthlyQuota : true;
  const overNewQuota = usage.data && usage.data.used > plan.monthlyQuota;

  async function submit() {
    setSubmitting(true);
    setError(null);
    const result = await changeApiPlan(plan.id, idempotencyKey);
    setSubmitting(false);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setError({ message: errorMessage(result), code: result.code });
      return;
    }
    await invalidateResource(queryClient, "/v1/billing");
    toast.success(
      result.data.effective === "immediate"
        ? t("changedNow", { name: plan.name })
        : t("changedLater", { name: plan.name, date: formatDay(result.data.effectiveFrom) }),
    );
    onClose();
  }

  return (
    <Dialog
      open
      onClose={submitting ? () => {} : onClose}
      icon={BoltIcon}
      title={t(upgrade ? "upgradeTitle" : "downgradeTitle", { name: plan.name })}
      description={t(upgrade ? "upgradeBody" : "downgradeBody")}
    >
      <div className="space-y-5">
        {error && (
          <Alert>
            {error.message}
            {error.code === "api_addon_required" && (
              <>
                {" "}
                <Link href="/settings/billing" className="font-medium underline">
                  {t("openBilling")}
                </Link>
              </>
            )}
          </Alert>
        )}
        <dl className="space-y-1.5 rounded-xl bg-zinc-50 p-4 text-sm ring-1 ring-zinc-200 ring-inset dark:bg-white/5 dark:ring-white/10">
          {current && (
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-600 dark:text-zinc-400">{t("from")}</dt>
              <dd className="text-zinc-900 tabular-nums dark:text-white">
                {current.name} · {formatMoney(current.price.amount, current.price.currency)}
              </dd>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-600 dark:text-zinc-400">{t("to")}</dt>
            <dd className="font-medium text-zinc-900 tabular-nums dark:text-white">
              {plan.name} · {formatMoney(plan.price.amount, plan.price.currency)}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-600 dark:text-zinc-400">{t("newQuota")}</dt>
            <dd className="text-zinc-900 tabular-nums dark:text-white">
              {format.number(plan.monthlyQuota)}
            </dd>
          </div>
        </dl>
        {!upgrade && overNewQuota && (
          <Alert tone="info">
            {t("overNewQuota", {
              used: format.number(usage.data?.used ?? 0),
              quota: format.number(plan.monthlyQuota),
            })}
          </Alert>
        )}
        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            {tc("cancel")}
          </Button>
          <Button onClick={submit} loading={submitting}>
            {t(upgrade ? "upgradeSubmit" : "downgradeSubmit")}
          </Button>
        </DialogActions>
      </div>
    </Dialog>
  );
}
