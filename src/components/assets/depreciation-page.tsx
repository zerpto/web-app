"use client";

import type { DepreciationRun, JournalEntry, Period } from "@zerpto/sdk";
import { CalendarDaysIcon, PlayIcon } from "@heroicons/react/24/outline";
import { CheckCircleIcon } from "@heroicons/react/20/solid";
import { useQueryClient } from "@tanstack/react-query";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useState } from "react";
import { entryTotal } from "@/components/finance/journal-page";
import { PeriodBadge } from "@/components/finance/status-badges";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Card, EmptyState, PageHeader } from "@/components/ui/page";
import { Spinner } from "@/components/ui/spinner";
import { Stat } from "@/components/ui/stat";
import { createDepreciationRun } from "@/lib/api/assets-api";
import { invalidateAccounting } from "@/lib/api/invalidate";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useAllRows, useCursorList } from "@/lib/api/use-cursor-list";
import { useAsset } from "@/lib/assets";
import { today, useFormatDay, useFormatMoney, dayKey } from "@/lib/format";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { useApiErrorMessage } from "@/lib/api/use-error-message";

type Run = DepreciationRun;
type Entry = JournalEntry;

function AssetName({ id }: { id: string }) {
  const asset = useAsset(id);
  return <>{asset.data ? `${asset.data.name} (${asset.data.code})` : "…"}</>;
}

/** /v1/assets/depreciation-runs: one run per accounting period, posted as a single journal entry. */
export function DepreciationPage() {
  const t = useTranslations("depreciation");
  const tc = useTranslations("common");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const periods = useCursorList("/v1/gl/periods", { limit: 100 });
  const entries = useAllRows("/v1/gl/journal-entries", {
    filters: { source: "asset_depreciation" },
  });
  const [running, setRunning] = useState<Period | null>(null);
  const [viewing, setViewing] = useState<{ period: Period; entry: Entry } | null>(null);
  const now = today();

  // The posted depreciation entry of each period tells whether it already ran (a reversed one allows a re-run).
  const runByPeriod = useMemo(() => {
    const map = new Map<string, Entry>();
    for (const entry of entries.rows) if (entry.status === "posted") map.set(entry.periodId, entry);
    return map;
  }, [entries.rows]);
  const rows = useMemo(
    () => [...periods.rows].sort((a, b) => b.startDate.getTime() - a.startDate.getTime()),
    [periods.rows],
  );

  const columns: Column<Period>[] = [
    {
      id: "name",
      header: t("period"),
      cell: (period) => (
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-medium text-zinc-900 dark:text-white">
            {period.name}
            {dayKey(period.startDate) <= now && now <= dayKey(period.endDate) && (
              <Badge tone="brand">{t("current")}</Badge>
            )}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {formatDay(period.startDate)} – {formatDay(period.endDate)}
          </p>
        </div>
      ),
    },
    {
      id: "status",
      header: t("periodStatus"),
      hideBelow: "sm",
      cell: (period) => <PeriodBadge status={period.status} />,
    },
    {
      id: "run",
      header: t("depreciation"),
      cell: (period) => {
        const entry = runByPeriod.get(period.id);
        if (!entry)
          return (
            <span className="text-zinc-400 dark:text-zinc-500">
              {period.status === "closed" ? t("closedNoRun") : t("notRun")}
            </span>
          );
        return (
          <span className="flex items-center gap-2">
            <CheckCircleIcon
              aria-hidden="true"
              className="text-accent-600 dark:text-accent-400 size-4"
            />
            <span className="font-medium text-zinc-900 tabular-nums dark:text-white">
              {formatMoney(entryTotal(entry), entry.currency)}
            </span>
          </span>
        );
      },
    },
    {
      id: "actions",
      header: tc("actions"),
      srOnly: true,
      align: "right",
      cell: (period) => {
        const entry = runByPeriod.get(period.id);
        if (entry) {
          return (
            <Button variant="ghost" size="sm" onClick={() => setViewing({ period, entry })}>
              {t("details")}
            </Button>
          );
        }
        if (period.status !== "open") return null;
        const future = dayKey(period.startDate) > now;
        return (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setRunning(period)}
            disabled={future}
            title={future ? t("notStarted") : undefined}
          >
            <PlayIcon aria-hidden="true" className="size-4" />
            {t("run")}
          </Button>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Link href="/accounting/assets" className={buttonStyles("secondary")}>
            {t("toAssets")}
          </Link>
        }
      />
      <Alert tone="info">{t("howItWorks")}</Alert>
      <DataTable
        list={{ ...periods, rows }}
        columns={columns}
        rowKey={(period) => period.id}
        empty={
          <EmptyState icon={CalendarDaysIcon} title={t("empty")} description={t("emptyBody")} />
        }
      />
      {running && <RunDialog period={running} onClose={() => setRunning(null)} />}
      {viewing && (
        <RunDetailsDialog
          period={viewing.period}
          entry={viewing.entry}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}

function RunDialog({ period, onClose }: { period: Period; onClose: () => void }) {
  const t = useTranslations("depreciation");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [run, setRun] = useState<Run | null>(null);
  const formatDay = useFormatDay();

  async function start() {
    setSubmitting(true);
    setError(null);
    const result = await createDepreciationRun(period.id, idempotencyKey);
    setSubmitting(false);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setError(errorMessage(result));
      return;
    }
    await invalidateAccounting(queryClient);
    setRun(result.data);
  }

  return (
    <Dialog
      open
      onClose={submitting ? () => {} : onClose}
      icon={PlayIcon}
      title={run ? t("resultTitle", { name: period.name }) : t("runTitle", { name: period.name })}
      description={
        run
          ? undefined
          : t("runBody", { start: formatDay(period.startDate), end: formatDay(period.endDate) })
      }
      size="lg"
    >
      {run ? (
        <div className="space-y-5">
          <RunResult run={run} />
          <DialogActions>
            <Button onClick={onClose}>{t("done")}</Button>
          </DialogActions>
        </div>
      ) : (
        <div className="space-y-5">
          {error && <Alert>{error}</Alert>}
          <DialogActions>
            <Button variant="secondary" onClick={onClose} disabled={submitting}>
              {tc("cancel")}
            </Button>
            <Button onClick={start} loading={submitting}>
              {submitting ? t("running") : t("runSubmit")}
            </Button>
          </DialogActions>
        </div>
      )}
    </Dialog>
  );
}

function RunDetailsDialog({
  period,
  entry,
  onClose,
}: {
  period: Period;
  entry: Entry;
  onClose: () => void;
}) {
  const t = useTranslations("depreciation");
  const query = useApiQuery(
    "/v1/assets/depreciation-runs/{id}",
    { id: entry.sourceId ?? "" },
    (request) => sdk.depreciation.getDepreciationRun(request),
    { enabled: Boolean(entry.sourceId), retry: false },
  );

  return (
    <Dialog
      open
      onClose={onClose}
      icon={CheckCircleIcon}
      title={t("resultTitle", { name: period.name })}
      size="lg"
    >
      <div className="space-y-5">
        {query.isPending && query.fetchStatus !== "idle" ? (
          <div className="grid place-items-center py-8">
            <Spinner className="size-6 text-zinc-400" />
          </div>
        ) : query.data ? (
          <RunResult run={query.data} />
        ) : (
          <Card className="p-4">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">{t("noRunDetails")}</p>
            <Link
              href={`/accounting/journal/${encodeURIComponent(entry.id)}`}
              className="text-brand-700 dark:text-brand-400 mt-2 inline-block text-sm font-medium hover:underline"
            >
              {t("viewJournal")}
            </Link>
          </Card>
        )}
        <DialogActions>
          <Button variant="secondary" onClick={onClose}>
            {t("close")}
          </Button>
        </DialogActions>
      </div>
    </Dialog>
  );
}

function RunResult({ run }: { run: Run }) {
  const t = useTranslations("depreciation");
  const formatMoney = useFormatMoney();

  if (run.status === "failed") return <Alert>{run.error || t("failed")}</Alert>;

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Stat label={t("assetsCount")} value={run.assetCount} />
        <Stat label={t("total")} value={formatMoney(run.totalDepreciation, run.currency)} />
      </div>
      {run.lines && run.lines.length > 0 && (
        <Card className="max-h-64 overflow-y-auto">
          <ul className="divide-y divide-zinc-200 text-sm dark:divide-white/10">
            {run.lines.map((line) => (
              <li
                key={line.assetId}
                className="flex items-center justify-between gap-4 px-4 py-2.5"
              >
                <Link
                  href={`/accounting/assets/${encodeURIComponent(line.assetId)}`}
                  className="hover:text-brand-700 dark:hover:text-brand-400 min-w-0 truncate text-zinc-900 hover:underline dark:text-white"
                >
                  <AssetName id={line.assetId} />
                </Link>
                <span className="shrink-0 text-zinc-700 tabular-nums dark:text-zinc-300">
                  {formatMoney(new Decimal(line.depreciation), run.currency)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {run.journalEntryId && (
        <Link
          href={`/accounting/journal/${encodeURIComponent(run.journalEntryId)}`}
          className="text-brand-700 dark:text-brand-400 inline-block text-sm font-medium hover:underline"
        >
          {t("viewJournal")}
        </Link>
      )}
    </div>
  );
}
