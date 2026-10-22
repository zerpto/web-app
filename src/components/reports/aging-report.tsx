"use client";

import { ChartBarIcon } from "@heroicons/react/24/outline";
import { keepPreviousData } from "@tanstack/react-query";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { TableFrame, tableStyles } from "@/components/ui/data-table";
import { Card, EmptyState, QueryError, TableSkeleton } from "@/components/ui/page";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { downloadCsv } from "@/lib/csv";
import { DOCS, type DocKind, dec } from "@/lib/finance";
import { today, useFormatMoney, toDate, dayKey } from "@/lib/format";
import { AsOfControls, ReportShell } from "./report-shell";

const BUCKETS = ["current", "days_1_30", "days_31_60", "days_61_90", "days_over_90"] as const;
const bucketLabel = {
  current: "current",
  days_1_30: "d1",
  days_31_60: "d2",
  days_61_90: "d3",
  days_over_90: "d4",
} as const;
const bucketBar = {
  current: "bg-accent-500",
  days_1_30: "bg-danger-300",
  days_31_60: "bg-danger-400",
  days_61_90: "bg-danger-500",
  days_over_90: "bg-brand-600",
} as const;
const cell = tableStyles.td;

/** GET /v1/reports/ar-aging and /ap-aging: who owes whom, bucketed by how overdue. */
export function AgingReport({ kind }: { kind: DocKind }) {
  const t = useTranslations("reports");
  const ta = useTranslations("reports.aging");
  const formatMoney = useFormatMoney();
  const [asOf, setAsOf] = useState(today());
  const options = { placeholderData: keepPreviousData };
  const request = { asOf: toDate(asOf) };
  const ar = useApiQuery("/v1/reports/ar-aging", request, (r) => sdk.reports.getArAging(r), {
    ...options,
    enabled: kind === "ar",
  });
  const ap = useApiQuery("/v1/reports/ap-aging", request, (r) => sdk.reports.getApAging(r), {
    ...options,
    enabled: kind === "ap",
  });
  const query = kind === "ar" ? ar : ap;
  const data = query.data;

  const rows = (data?.rows ?? []).map((row) => ({
    id: row.partyId ?? "",
    name: row.partyName ?? "",
    current: row.current ?? "0",
    days_1_30: row.days130 ?? "0",
    days_31_60: row.days3160 ?? "0",
    days_61_90: row.days6190 ?? "0",
    days_over_90: row.daysOver90 ?? "0",
    total: row.total ?? "0",
  }));
  const totals = {
    current: data?.totals?.current ?? "0",
    days_1_30: data?.totals?.days130 ?? "0",
    days_31_60: data?.totals?.days3160 ?? "0",
    days_61_90: data?.totals?.days6190 ?? "0",
    days_over_90: data?.totals?.daysOver90 ?? "0",
    total: data?.totals?.total ?? "0",
  };
  const overdue = BUCKETS.slice(1).reduce((sum, key) => sum.plus(dec(totals[key])), dec(0));
  const grand = dec(totals.total);

  return (
    <ReportShell
      title={t(kind === "ar" ? "names.arAging" : "names.apAging")}
      description={t(kind === "ar" ? "about.arAging" : "about.apAging")}
      controls={<AsOfControls value={asOf} onChange={setAsOf} />}
      isFetching={query.isFetching && !query.isPending}
      onExport={
        data &&
        (() =>
          downloadCsv(`${kind}-aging-${dayKey(data.asOf)}`, [
            [ta("party"), ...BUCKETS.map((key) => ta(bucketLabel[key])), ta("total")],
            ...rows.map((r) => [r.name, ...BUCKETS.map((key) => r[key]), r.total]),
            [ta("total"), ...BUCKETS.map((key) => totals[key]), totals.total],
          ]))
      }
    >
      {query.isPending ? (
        <Card>
          <TableSkeleton rows={5} />
        </Card>
      ) : query.isError ? (
        <Card>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </Card>
      ) : data ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-5">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{ta("total")}</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">
                {formatMoney(grand, data.currency)}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{ta("overdueTotal")}</p>
              <p className="text-danger-700 dark:text-danger-400 mt-1 text-2xl font-semibold tracking-tight tabular-nums">
                {formatMoney(overdue, data.currency)}
              </p>
            </Card>
            <Card className="p-5">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{ta("current")}</p>
              <p className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">
                {formatMoney(totals.current, data.currency)}
              </p>
            </Card>
          </div>

          {grand.gt(0) && (
            <div
              role="img"
              aria-label={BUCKETS.map(
                (key) => `${ta(bucketLabel[key])}: ${formatMoney(totals[key], data.currency)}`,
              ).join(", ")}
              className="flex h-3 overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10"
            >
              {BUCKETS.map((key) => (
                <div
                  key={key}
                  className={bucketBar[key]}
                  style={{ width: `${dec(totals[key]).div(grand).times(100).toNumber()}%` }}
                />
              ))}
            </div>
          )}

          <TableFrame>
            {rows.length === 0 ? (
              <EmptyState
                icon={ChartBarIcon}
                title={ta(kind === "ar" ? "nothingOwedAr" : "nothingOwedAp")}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className={tableStyles.table}>
                  <thead className={tableStyles.thead}>
                    <tr>
                      <th scope="col" className={clsx(cell, "font-medium")}>
                        {ta(kind === "ar" ? "customer" : "vendor")}
                      </th>
                      {BUCKETS.map((key) => (
                        <th
                          key={key}
                          scope="col"
                          className={clsx(cell, "text-right font-medium whitespace-nowrap")}
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              aria-hidden="true"
                              className={clsx("size-2 rounded-full", bucketBar[key])}
                            />
                            {ta(bucketLabel[key])}
                          </span>
                        </th>
                      ))}
                      <th scope="col" className={clsx(cell, "text-right font-medium")}>
                        {ta("total")}
                      </th>
                    </tr>
                  </thead>
                  <tbody className={tableStyles.tbody}>
                    {rows.map((row) => (
                      <tr key={row.id}>
                        <td className={cell}>
                          <Link
                            href={`${DOCS[kind].invoicesHref}?${DOCS[kind].partyParam}=${row.id}`}
                            className="hover:text-brand-700 dark:hover:text-brand-400 font-medium text-zinc-900 hover:underline dark:text-white"
                          >
                            {row.name}
                          </Link>
                        </td>
                        {BUCKETS.map((key) => (
                          <td
                            key={key}
                            className={clsx(
                              cell,
                              "text-right text-zinc-700 tabular-nums dark:text-zinc-300",
                            )}
                          >
                            {dec(row[key]).isZero() ? "—" : formatMoney(row[key], data.currency)}
                          </td>
                        ))}
                        <td
                          className={clsx(
                            cell,
                            "text-right font-medium text-zinc-900 tabular-nums dark:text-white",
                          )}
                        >
                          {formatMoney(row.total, data.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="border-t border-zinc-200 bg-zinc-50/60 font-semibold dark:border-white/10 dark:bg-white/[0.02]">
                    <tr>
                      <td className={cell}>{ta("total")}</td>
                      {BUCKETS.map((key) => (
                        <td key={key} className={clsx(cell, "text-right tabular-nums")}>
                          {formatMoney(totals[key], data.currency)}
                        </td>
                      ))}
                      <td className={clsx(cell, "text-right tabular-nums")}>
                        {formatMoney(totals.total, data.currency)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </TableFrame>
        </div>
      ) : null}
    </ReportShell>
  );
}
