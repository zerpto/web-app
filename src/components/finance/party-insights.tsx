"use client";

import { ChevronDownIcon } from "@heroicons/react/20/solid";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";
import { FunnelChart } from "@/components/charts/funnel-chart";
import { MiniLines, MiniFunnel, MiniStack } from "@/components/charts/mini-charts";
import { MonthlyBars } from "@/components/charts/monthly-bars";
import { StackedBar } from "@/components/charts/stacked-bar";
import { Badge } from "@/components/ui/badge";
import { DetailSection, DetailStats } from "@/components/ui/detail";
import { QueryError } from "@/components/ui/page";
import { useBaseCurrency } from "@/lib/finance";
import { useFormatMoney } from "@/lib/format";
import { useStoredFlag } from "@/lib/use-stored-flag";
import {
  AGING_BUCKETS,
  FUNNEL_STEPS,
  type InsightsKind,
  usePartyInsights,
} from "@/lib/party-insights";

const AGING_COLORS = [
  "var(--viz-age-0)",
  "var(--viz-age-1)",
  "var(--viz-age-2)",
  "var(--viz-age-3)",
  "var(--viz-age-4)",
];
const FUNNEL_COLORS = [
  "var(--viz-step-1)",
  "var(--viz-step-2)",
  "var(--viz-step-3)",
  "var(--viz-step-4)",
];

/**
 * How the relationship with a vendor or customer is going, above the tabs: key figures and three
 * charts (billed vs paid by month, aging, order-to-payment funnel). Collapsible, and the choice is
 * remembered in this browser. The numbers are samples for now (see `usePartyInsights`).
 */
export function PartyInsights({ kind, partyId }: { kind: InsightsKind; partyId: string }) {
  const ts = useTranslations("parties.insights");
  // Same wording keys under `ap` and `ar`; only the text differs (billed/invoiced, received/delivered).
  const t = (key: string, values?: Record<string, string | number>) =>
    ts(`${kind}.${key}` as "ap.kpi.paid", values);
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const currency = useBaseCurrency();
  const query = usePartyInsights(kind, partyId);
  const [collapsed, setCollapsed] = useStoredFlag(
    `zerpto.${kind === "ap" ? "vendor" : "customer"}-insights-collapsed`,
  );

  const money = (value: number) => formatMoney(String(value), currency);
  // Short form for the small charts: IDR 63.2M, IDR 1.2B.
  const short = (value: number) =>
    format.number(value, {
      style: "currency",
      currency,
      notation: "compact",
      maximumFractionDigits: 1,
    });
  const axis = (value: number) =>
    format.number(value, { notation: "compact", maximumFractionDigits: 1 });
  const percent = (ratio: number) =>
    format.number(ratio, { style: "percent", maximumFractionDigits: 0 });

  const data = query.data;
  const monthly = useMemo(
    () =>
      data?.monthly.map((point) => ({
        label: format.dateTime(point.month, { month: "short", year: "2-digit" }),
        a: Number(point.billed),
        b: Number(point.paid),
      })) ?? [],
    [data, format],
  );

  const agingSegments = AGING_BUCKETS.map((bucket, index) => ({
    key: bucket,
    label: t(`aging.${bucket}`),
    value: Number(data?.aging.find((a) => a.bucket === bucket)?.amount ?? 0),
    color: AGING_COLORS[index],
  }));
  const funnelSteps = FUNNEL_STEPS.map((step, index) => ({
    key: step,
    label: t(`funnel.${step}`),
    value: Number(data?.funnel.find((f) => f.step === step)?.amount ?? 0),
    color: FUNNEL_COLORS[index],
  }));

  return (
    <DetailSection>
      <div className="flex items-center gap-3 py-2 pr-(--gutter) pl-(--row-start)">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{ts("title")}</h2>
        {data?.sample && <Badge tone="warning">{ts("sample")}</Badge>}
        {collapsed && data && (
          <div className="ml-2 hidden items-center gap-6 border-l border-zinc-200 pl-4 lg:flex dark:border-white/10">
            <MiniLines
              data={monthly}
              label={t("monthly.title")}
              summary={`${t("monthly.billed")} ${short(Number(data.kpis.billed))} · ${t("monthly.paid")} ${short(Number(data.kpis.paid))}`}
              seriesA={t("monthly.billed")}
              seriesB={t("monthly.paid")}
              formatValue={short}
            />
            <MiniStack
              segments={agingSegments}
              label={t("aging.title")}
              summary={`${t("kpi.outstanding")} ${short(Number(data.kpis.outstanding))} · ${t("kpi.overdue")} ${short(Number(data.kpis.overdue))}`}
              formatValue={short}
              formatPercent={percent}
            />
            <MiniFunnel
              steps={funnelSteps}
              label={t("funnel.title")}
              summary={funnelSteps.map((step) => `${step.label} ${short(step.value)}`).join(" · ")}
              formatValue={short}
              formatPercent={percent}
            />
          </div>
        )}
        <button
          type="button"
          aria-expanded={!collapsed}
          onClick={() => setCollapsed(!collapsed)}
          className="focus-visible:outline-brand-600 ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 focus-visible:outline-2 dark:text-zinc-300 dark:hover:bg-white/10"
        >
          {collapsed ? ts("show") : ts("hide")}
          <ChevronDownIcon
            aria-hidden="true"
            className={`size-4 transition-transform ${collapsed ? "" : "rotate-180"}`}
          />
        </button>
      </div>

      {!collapsed &&
        (query.isError ? (
          <QueryError
            error={{ ok: false, code: "unknown", message: "" }}
            onRetry={() => query.refetch()}
          />
        ) : !data ? (
          <div
            aria-busy="true"
            className="grid gap-4 border-t border-zinc-200 py-4 pr-(--gutter) pl-(--row-start) xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] dark:border-white/10"
          >
            <div className="h-56 animate-pulse rounded-lg bg-zinc-100 dark:bg-white/5" />
            <div className="h-56 animate-pulse rounded-lg bg-zinc-100 dark:bg-white/5" />
          </div>
        ) : (
          <>
            <div className="border-t border-zinc-200 dark:border-white/10">
              <DetailStats
                nested
                columns={4}
                items={[
                  { label: t("kpi.outstanding"), value: money(Number(data.kpis.outstanding)) },
                  { label: t("kpi.overdue"), value: money(Number(data.kpis.overdue)) },
                  { label: t("kpi.billed"), value: money(Number(data.kpis.billed)) },
                  { label: t("kpi.paid"), value: money(Number(data.kpis.paid)) },
                ]}
              />
            </div>
            <div className="grid gap-x-8 gap-y-6 border-t border-zinc-200 py-4 pr-(--gutter) pl-(--row-start) lg:grid-cols-2 xl:grid-cols-3 dark:border-white/10">
              <section className="min-w-0 lg:col-span-2 xl:col-span-1">
                <h3 className="mb-2 text-xs font-semibold text-zinc-500 uppercase dark:text-zinc-400">
                  {t("monthly.title")}
                </h3>
                <MonthlyBars
                  data={monthly}
                  seriesA={t("monthly.billed")}
                  seriesB={t("monthly.paid")}
                  formatValue={money}
                  formatAxis={axis}
                  ariaLabel={t("monthly.aria")}
                  height={270}
                />
              </section>
              <section className="min-w-0">
                <h3 className="mb-2 text-xs font-semibold text-zinc-500 uppercase dark:text-zinc-400">
                  {t("aging.title")}
                </h3>
                <StackedBar
                  segments={agingSegments}
                  formatValue={money}
                  formatPercent={percent}
                  ariaLabel={t("aging.aria")}
                />
              </section>
              <section className="min-w-0">
                <h3 className="mb-2 text-xs font-semibold text-zinc-500 uppercase dark:text-zinc-400">
                  {t("funnel.title")}
                </h3>
                <FunnelChart
                  steps={funnelSteps}
                  formatValue={money}
                  formatPercent={percent}
                  ariaLabel={t("funnel.aria")}
                />
              </section>
            </div>
          </>
        ))}
    </DetailSection>
  );
}
