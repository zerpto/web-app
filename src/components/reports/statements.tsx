"use client";

import type { ReportSection } from "@zerpto/sdk";
import { CheckCircleIcon, ExclamationTriangleIcon } from "@heroicons/react/20/solid";
import { ChartBarIcon } from "@heroicons/react/24/outline";
import { keepPreviousData } from "@tanstack/react-query";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { TableFrame, tableStyles } from "@/components/ui/data-table";
import { Card, EmptyState, QueryError, TableSkeleton } from "@/components/ui/page";
import { downloadCsv } from "@/lib/csv";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { dec } from "@/lib/finance";
import { rangePreset, today, useFormatMoney, toDate, dayKey } from "@/lib/format";
import { AsOfControls, RangeControls, ReportShell } from "./report-shell";

type RawSection = ReportSection;
type Section = {
  name: string;
  total: string;
  rows: { id: string; code: string; name: string; amount: string }[];
};

/** The generated types mark every report row field optional; normalise once. */
function section(raw: RawSection): Section {
  return {
    name: raw.name,
    total: raw.total,
    rows: raw.rows.map((r) => ({
      id: r.accountId ?? "",
      code: r.code ?? "",
      name: r.name ?? "",
      amount: r.amount ?? "0",
    })),
  };
}

function ReportState({
  query,
  children,
}: {
  query: { isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown };
  children: React.ReactNode;
}) {
  if (query.isPending) {
    return (
      <Card>
        <TableSkeleton rows={6} />
      </Card>
    );
  }
  if (query.isError) {
    return (
      <Card>
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      </Card>
    );
  }
  return <>{children}</>;
}

function Check({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  return (
    <p
      role="status"
      className={clsx(
        "flex items-center gap-2 text-sm font-medium",
        ok ? "text-accent-700 dark:text-accent-400" : "text-danger-700 dark:text-danger-400",
      )}
    >
      {ok ? (
        <CheckCircleIcon aria-hidden="true" className="size-5" />
      ) : (
        <ExclamationTriangleIcon aria-hidden="true" className="size-5" />
      )}
      {children}
    </p>
  );
}

function AccountLink({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <Link
      href={`/accounting/journal?account=${id}`}
      className="hover:text-brand-700 dark:hover:text-brand-400 text-zinc-900 hover:underline dark:text-white"
    >
      {children}
    </Link>
  );
}

const cell = tableStyles.td;

/** GET /v1/reports/trial-balance */
export function TrialBalanceReport() {
  const t = useTranslations("reports");
  const formatMoney = useFormatMoney();
  const [asOf, setAsOf] = useState(today());
  const query = useApiQuery(
    "/v1/reports/trial-balance",
    { asOf: toDate(asOf) },
    (request) => sdk.reports.getTrialBalance(request),
    { placeholderData: keepPreviousData },
  );
  const data = query.data;
  const diff = data ? dec(data.totalDebit).minus(dec(data.totalCredit)) : dec(0);
  const rows = (data?.rows ?? []).map((r) => ({
    id: r.accountId ?? "",
    code: r.code ?? "",
    name: r.name ?? "",
    debit: r.debit ?? "0",
    credit: r.credit ?? "0",
  }));

  return (
    <ReportShell
      title={t("names.trialBalance")}
      description={t("about.trialBalance")}
      controls={<AsOfControls value={asOf} onChange={setAsOf} />}
      isFetching={query.isFetching && !query.isPending}
      onExport={
        data &&
        (() =>
          downloadCsv(`trial-balance-${dayKey(data.asOf)}`, [
            [t("code"), t("account"), t("debit"), t("credit")],
            ...rows.map((r) => [r.code, r.name, r.debit, r.credit]),
            [t("total"), "", data.totalDebit, data.totalCredit],
          ]))
      }
    >
      <ReportState query={query}>
        {data && (
          <TableFrame>
            {rows.length === 0 ? (
              <EmptyState
                icon={ChartBarIcon}
                title={t("noActivity")}
                description={t("noActivityBody")}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className={tableStyles.table}>
                  <thead className={tableStyles.thead}>
                    <tr>
                      <th scope="col" className={clsx(cell, "w-28 font-medium")}>
                        {t("code")}
                      </th>
                      <th scope="col" className={clsx(cell, "font-medium")}>
                        {t("account")}
                      </th>
                      <th scope="col" className={clsx(cell, "text-right font-medium")}>
                        {t("debit")}
                      </th>
                      <th scope="col" className={clsx(cell, "text-right font-medium")}>
                        {t("credit")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className={tableStyles.tbody}>
                    {rows.map((row) => (
                      <tr key={row.id}>
                        <td
                          className={clsx(
                            cell,
                            "font-mono text-xs text-zinc-600 dark:text-zinc-400",
                          )}
                        >
                          {row.code}
                        </td>
                        <td className={cell}>
                          <AccountLink id={row.id}>{row.name}</AccountLink>
                        </td>
                        <td
                          className={clsx(
                            cell,
                            "text-right text-zinc-900 tabular-nums dark:text-white",
                          )}
                        >
                          {dec(row.debit).isZero() ? "" : formatMoney(row.debit, data.currency)}
                        </td>
                        <td
                          className={clsx(
                            cell,
                            "text-right text-zinc-900 tabular-nums dark:text-white",
                          )}
                        >
                          {dec(row.credit).isZero() ? "" : formatMoney(row.credit, data.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-zinc-200 bg-zinc-50/60 font-semibold dark:border-white/10 dark:bg-white/[0.02]">
                    <tr>
                      <td className={cell} colSpan={2}>
                        {t("total")}
                      </td>
                      <td className={clsx(cell, "text-right tabular-nums")}>
                        {formatMoney(data.totalDebit, data.currency)}
                      </td>
                      <td className={clsx(cell, "text-right tabular-nums")}>
                        {formatMoney(data.totalCredit, data.currency)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
            <div className="border-t border-zinc-200 py-2 pr-(--gutter) pl-(--row-start) dark:border-white/10">
              <Check ok={diff.isZero()}>
                {diff.isZero()
                  ? t("balanced")
                  : t("unbalanced", { amount: formatMoney(diff.abs(), data.currency) })}
              </Check>
            </div>
          </TableFrame>
        )}
      </ReportState>
    </ReportShell>
  );
}

function SectionTable({ section, currency }: { section: Section; currency: string }) {
  const formatMoney = useFormatMoney();
  return (
    <div>
      <h3 className="bg-zinc-50 px-4 py-2.5 text-xs font-semibold tracking-wide text-zinc-600 uppercase sm:px-6 dark:bg-white/5 dark:text-zinc-400">
        {section.name}
      </h3>
      <table className={tableStyles.table}>
        <tbody className="divide-y divide-zinc-100 dark:divide-white/5">
          {section.rows.map((row) => (
            <tr key={row.id}>
              <td className={clsx(cell, "w-24 font-mono text-xs text-zinc-500 dark:text-zinc-400")}>
                {row.code}
              </td>
              <td className={cell}>
                <AccountLink id={row.id}>{row.name}</AccountLink>
              </td>
              <td className={clsx(cell, "text-right text-zinc-900 tabular-nums dark:text-white")}>
                {formatMoney(row.amount, currency)}
              </td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-zinc-200 font-semibold dark:border-white/10">
            <td className={cell} colSpan={2}>
              {section.name}
            </td>
            <td className={clsx(cell, "text-right text-zinc-900 tabular-nums dark:text-white")}>
              {formatMoney(section.total, currency)}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

/** GET /v1/reports/profit-and-loss */
export function ProfitAndLossReport() {
  const t = useTranslations("reports");
  const formatMoney = useFormatMoney();
  const [range, setRange] = useState(() => {
    const { start } = rangePreset("thisMonth");
    return { start, end: today() };
  });
  const query = useApiQuery(
    "/v1/reports/profit-and-loss",
    { startDate: toDate(range.start), endDate: toDate(range.end) },
    (request) => sdk.reports.getProfitAndLoss(request),
    { placeholderData: keepPreviousData },
  );
  const data = query.data;
  const net = data ? dec(data.netIncome) : dec(0);
  const sections = (data?.sections ?? []).map(section);

  return (
    <ReportShell
      title={t("names.profitAndLoss")}
      description={t("about.profitAndLoss")}
      controls={<RangeControls start={range.start} end={range.end} onChange={setRange} />}
      isFetching={query.isFetching && !query.isPending}
      onExport={
        data &&
        (() =>
          downloadCsv(`profit-and-loss-${dayKey(data.startDate)}-${dayKey(data.endDate)}`, [
            [t("code"), t("account"), t("amount")],
            ...sections.flatMap((s) => [
              [s.name, "", ""],
              ...s.rows.map((r) => [r.code, r.name, r.amount]),
              [t("total"), s.name, s.total],
            ]),
            [t("netIncome"), "", data.netIncome],
          ]))
      }
    >
      <ReportState query={query}>
        {data && (
          <>
            <Card
              className={clsx(
                "mb-6 flex flex-wrap items-baseline justify-between gap-3 p-6",
                net.isNegative()
                  ? "ring-danger-200 dark:ring-danger-500/30"
                  : "ring-accent-200 dark:ring-accent-500/30",
              )}
            >
              <div>
                <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                  {t("netIncome")}
                </p>
                <p className="mt-1 text-3xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">
                  {formatMoney(net, data.currency)}
                </p>
              </div>
              <span
                className={clsx(
                  "rounded-full px-3 py-1 text-sm font-medium",
                  net.isNegative()
                    ? "bg-danger-50 text-danger-800 dark:bg-danger-500/10 dark:text-danger-300"
                    : "bg-accent-50 text-accent-800 dark:bg-accent-500/10 dark:text-accent-300",
                )}
              >
                {net.isNegative() ? t("netLoss") : t("netProfit")}
              </span>
            </Card>
            <Card className="divide-y divide-zinc-200 overflow-hidden dark:divide-white/10">
              {sections.length === 0 ? (
                <EmptyState
                  icon={ChartBarIcon}
                  title={t("noActivity")}
                  description={t("noActivityBody")}
                />
              ) : (
                sections.map((sec) => (
                  <SectionTable key={sec.name} section={sec} currency={data.currency} />
                ))
              )}
            </Card>
          </>
        )}
      </ReportState>
    </ReportShell>
  );
}

/** GET /v1/reports/balance-sheet */
export function BalanceSheetReport() {
  const t = useTranslations("reports");
  const formatMoney = useFormatMoney();
  const [asOf, setAsOf] = useState(today());
  const query = useApiQuery(
    "/v1/reports/balance-sheet",
    { asOf: toDate(asOf) },
    (request) => sdk.reports.getBalanceSheet(request),
    { placeholderData: keepPreviousData },
  );
  const data = query.data;
  const diff = data ? dec(data.totalAssets).minus(dec(data.totalLiabilitiesAndEquity)) : dec(0);
  const assets = (data?.assets ?? []).map(section);
  const liabilities = (data?.liabilities ?? []).map(section);
  const equity = (data?.equity ?? []).map(section);

  return (
    <ReportShell
      title={t("names.balanceSheet")}
      description={t("about.balanceSheet")}
      controls={<AsOfControls value={asOf} onChange={setAsOf} />}
      isFetching={query.isFetching && !query.isPending}
      onExport={
        data &&
        (() =>
          downloadCsv(`balance-sheet-${dayKey(data.asOf)}`, [
            [t("code"), t("account"), t("amount")],
            ...[...assets, ...liabilities, ...equity].flatMap((s) => [
              [s.name, "", ""],
              ...s.rows.map((r) => [r.code, r.name, r.amount]),
              [t("total"), s.name, s.total],
            ]),
            [t("totalAssets"), "", data.totalAssets],
            [t("totalLiabilitiesEquity"), "", data.totalLiabilitiesAndEquity],
          ]))
      }
    >
      <ReportState query={query}>
        {data && (
          <div className="space-y-6">
            <div className="grid items-start gap-6 lg:grid-cols-2">
              <Card className="divide-y divide-zinc-200 overflow-hidden dark:divide-white/10">
                <h2 className="px-4 py-3 text-sm font-semibold text-zinc-900 sm:px-6 dark:text-white">
                  {t("assets")}
                </h2>
                {assets.map((sec) => (
                  <SectionTable key={sec.name} section={sec} currency={data.currency} />
                ))}
                <div className="flex justify-between bg-zinc-50/60 px-4 py-4 text-sm font-semibold text-zinc-900 sm:px-6 dark:bg-white/[0.02] dark:text-white">
                  <span>{t("totalAssets")}</span>
                  <span className="tabular-nums">
                    {formatMoney(data.totalAssets, data.currency)}
                  </span>
                </div>
              </Card>
              <Card className="divide-y divide-zinc-200 overflow-hidden dark:divide-white/10">
                <h2 className="px-4 py-3 text-sm font-semibold text-zinc-900 sm:px-6 dark:text-white">
                  {t("liabilities")} &amp; {t("equity")}
                </h2>
                {[...liabilities, ...equity].map((sec) => (
                  <SectionTable key={sec.name} section={sec} currency={data.currency} />
                ))}
                <div className="flex justify-between bg-zinc-50/60 px-4 py-4 text-sm font-semibold text-zinc-900 sm:px-6 dark:bg-white/[0.02] dark:text-white">
                  <span>{t("totalLiabilitiesEquity")}</span>
                  <span className="tabular-nums">
                    {formatMoney(data.totalLiabilitiesAndEquity, data.currency)}
                  </span>
                </div>
              </Card>
            </div>
            <Check ok={diff.isZero()}>
              {diff.isZero()
                ? t("bsBalanced")
                : t("bsUnbalanced", { amount: formatMoney(diff.abs(), data.currency) })}
            </Check>
          </div>
        )}
      </ReportState>
    </ReportShell>
  );
}
