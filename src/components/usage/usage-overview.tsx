"use client";

import type { UsagePeriod } from "@zerpto/sdk";
import { ChartBarSquareIcon } from "@heroicons/react/24/outline";
import clsx from "clsx";
import { useFormatter, useNow, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Card, EmptyState, QueryError } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useFormatDay, useFormatMoney, dayKey, endOfDay } from "@/lib/format";
import {
  type ApiPlan,
  type GroupBy,
  useApiPlans,
  useUsageAlerts,
  percentTone,
  usagePercent,
  useUsageSummary,
} from "@/lib/usage";

type Period = UsagePeriod;

/** The meter, the per-key breakdown and past periods. */
export function UsageOverview({ onChangePlan }: { onChangePlan: () => void }) {
  const t = useTranslations("usage");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const now = useNow();
  const [groupBy, setGroupBy] = useState<GroupBy>("key");
  const query = useUsageSummary(groupBy);
  const alerts = useUsageAlerts();
  const { plans } = useApiPlans();

  if (query.isPending) {
    return (
      <div
        aria-busy="true"
        className="h-72 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (query.isError) {
    return (
      <Card>
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      </Card>
    );
  }

  const data = query.data;
  const percent = usagePercent(data.used, data.quota);
  const tone = percentTone(percent);
  const plan = plans.find((candidate) => candidate.id === data.planId);
  const thresholds = alerts.data?.enabled ? alerts.data.thresholdsPercent : [];
  const daysLeft = Math.max(
    0,
    Math.ceil((endOfDay(data.periodEnd).getTime() - now.getTime()) / 86_400_000),
  );
  const total = data.breakdown.reduce((sum, row) => sum + row.requestCount, 0);

  return (
    <div className="space-y-6">
      {data.meteringMode === "shadow" && <Alert tone="info">{t("shadow")}</Alert>}

      <Card className="p-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
            {t("period", { start: formatDay(data.periodStart), end: formatDay(data.periodEnd) })}
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {t("resets", { days: daysLeft })}
          </p>
        </div>

        <p className="mt-4 text-4xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">
          {format.number(data.used)}
          <span className="ml-2 text-lg font-normal text-zinc-500 dark:text-zinc-400">
            {t("ofQuota", { quota: format.number(data.quota) })}
          </span>
        </p>

        <div className="relative mt-5">
          <div
            role="progressbar"
            aria-label={t("meter")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.min(100, Math.round(percent))}
            className="h-3 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10"
          >
            <div
              className={clsx("h-full rounded-full transition-[width]", tone.bar)}
              style={{ width: `${Math.min(100, percent)}%` }}
            />
          </div>
          {thresholds
            .filter((value) => value <= 100)
            .map((value) => (
              <span
                key={value}
                aria-hidden="true"
                className="absolute top-0 h-3 w-px bg-zinc-900/40 dark:bg-white/50"
                style={{ left: `${value}%` }}
                title={t("alertAt", { percent: value })}
              />
            ))}
        </div>
        <div className="mt-2 flex justify-between text-xs text-zinc-500 dark:text-zinc-400">
          <span>{t("percentUsed", { percent: Math.round(percent) })}</span>
          <span>
            {data.overage > 0
              ? t("overBy", { count: format.number(data.overage) })
              : t("remaining", { count: format.number(data.remaining) })}
          </span>
        </div>

        {data.overage > 0 && (
          <div className="bg-danger-50 text-danger-800 ring-danger-200 dark:bg-danger-500/10 dark:text-danger-300 dark:ring-danger-500/20 mt-5 rounded-xl p-4 text-sm ring-1 ring-inset">
            <p className="font-medium">
              {t("overageTitle", { count: format.number(data.overage) })}
            </p>
            <p className="mt-0.5">
              {data.estimatedOverageCharge
                ? t(data.meteringMode === "shadow" ? "overageChargeShadow" : "overageCharge", {
                    amount: formatMoney(
                      data.estimatedOverageCharge.amount,
                      data.estimatedOverageCharge.currency,
                    ),
                  })
                : t("overageNoCharge")}
            </p>
            <Button variant="secondary" size="sm" className="mt-3" onClick={onChangePlan}>
              {t("upgrade")}
            </Button>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 pt-4 text-sm dark:border-white/10">
          <p className="text-zinc-600 dark:text-zinc-400">
            {t("currentPlan")}:{" "}
            <span className="font-medium text-zinc-900 dark:text-white">
              {plan?.name ?? data.planId}
            </span>
            {plan && ` · ${t("rateLimit", { count: plan.rateLimitPerMinute ?? 0 })}`}
          </p>
          <Button variant="ghost" size="sm" onClick={onChangePlan}>
            {t("changePlan")}
          </Button>
        </div>
      </Card>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("breakdown")}</h2>
          <SegmentedControl
            label={t("groupBy")}
            value={groupBy}
            onChange={setGroupBy}
            options={[
              { value: "key", label: t("byKey") },
              { value: "app", label: t("byApp") },
            ]}
          />
        </div>
        <Card className="overflow-hidden">
          {data.breakdown.length === 0 ? (
            <EmptyState
              icon={ChartBarSquareIcon}
              title={t("noUsage")}
              description={t("noUsageBody")}
            />
          ) : (
            <ul className="divide-y divide-zinc-200 dark:divide-white/10">
              {[...data.breakdown]
                .sort((a, b) => b.requestCount - a.requestCount)
                .map((row) => {
                  const share = total > 0 ? (row.requestCount / total) * 100 : 0;
                  return (
                    <li key={`${row.sourceType}:${row.sourceId}`} className="px-6 py-4">
                      <div className="flex items-baseline justify-between gap-4 text-sm">
                        <span className="min-w-0 truncate font-medium text-zinc-900 dark:text-white">
                          {row.name ?? row.sourceId}
                          {row.sourceType === "key" && (
                            <Link
                              href="/settings/api-keys"
                              className="text-brand-700 dark:text-brand-400 ml-2 text-xs font-normal hover:underline"
                            >
                              {t("manageKeys")}
                            </Link>
                          )}
                        </span>
                        <span className="shrink-0 text-zinc-600 tabular-nums dark:text-zinc-400">
                          {format.number(row.requestCount)} · {Math.round(share)}%
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10">
                        <div
                          className="bg-brand-600 h-full rounded-full"
                          style={{ width: `${share}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
            </ul>
          )}
        </Card>
      </section>

      <History />
    </div>
  );
}

function History() {
  const t = useTranslations("usage");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const { plans } = useApiPlans();
  const list = useCursorList("/v1/billing/usage/history", { limit: 12 });

  const columns: Column<Period>[] = [
    {
      id: "period",
      header: t("historyPeriod"),
      cell: (row) => (
        <span className="font-medium text-zinc-900 dark:text-white">
          {formatDay(row.periodStart)} – {formatDay(row.periodEnd)}
        </span>
      ),
    },
    {
      id: "plan",
      header: t("historyPlan"),
      hideBelow: "md",
      cell: (row) => (
        <span className="text-zinc-600 dark:text-zinc-300">
          {plans.find((plan: ApiPlan) => plan.id === row.planId)?.name ?? row.planId}
        </span>
      ),
    },
    {
      id: "used",
      header: t("historyUsed"),
      align: "right",
      cell: (row) => (
        <span className="tabular-nums">
          {format.number(row.used)}{" "}
          <span className="text-zinc-400">/ {format.number(row.quota)}</span>
        </span>
      ),
    },
    {
      id: "overage",
      header: t("historyOverage"),
      align: "right",
      hideBelow: "sm",
      cell: (row) =>
        row.overage > 0 ? (
          <span className="text-danger-700 dark:text-danger-400 tabular-nums">
            {format.number(row.overage)}
            {row.overageCharge &&
              ` · ${formatMoney(row.overageCharge.amount, row.overageCharge.currency)}`}
          </span>
        ) : (
          "—"
        ),
    },
    {
      id: "invoice",
      header: t("historyInvoice"),
      align: "right",
      hideBelow: "lg",
      cell: (row) =>
        row.invoiceId ? (
          <Link
            href={`/settings/billing/invoices/${encodeURIComponent(row.invoiceId)}`}
            className="text-brand-700 dark:text-brand-400 font-medium hover:underline"
          >
            {t("viewInvoice")}
          </Link>
        ) : (
          "—"
        ),
    },
  ];

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("history")}</h2>
      <DataTable
        list={list}
        columns={columns}
        rowKey={(row) => dayKey(row.periodStart)}
        empty={
          <EmptyState
            icon={ChartBarSquareIcon}
            title={t("historyEmpty")}
            description={t("historyEmptyBody")}
          />
        }
      />
    </section>
  );
}
