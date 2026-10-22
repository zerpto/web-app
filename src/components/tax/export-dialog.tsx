"use client";

import {
  ArrowDownTrayIcon,
  CheckCircleIcon,
  DocumentArrowDownIcon,
} from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import Decimal from "decimal.js";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { RangeControls } from "@/components/reports/report-shell";
import { Alert } from "@/components/ui/alert";
import { Button, buttonStyles } from "@/components/ui/button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { createTaxExport } from "@/lib/api/tax-api";
import { useAllRows } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { rangePreset, useFormatDay, useFormatMoney, toDate } from "@/lib/format";

/** Builds the Coretax import file for a period, then follows the background job to the download. */
export function TaxExportDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations("taxInvoices");
  const [exportId, setExportId] = useState<string | null>(null);

  return (
    <Dialog
      open
      onClose={onClose}
      icon={DocumentArrowDownIcon}
      title={t("exportTitle")}
      description={exportId ? undefined : t("exportBody")}
      size="lg"
    >
      {exportId ? (
        <Progress id={exportId} onClose={onClose} onRetry={() => setExportId(null)} />
      ) : (
        <ExportForm onClose={onClose} onStarted={setExportId} />
      )}
    </Dialog>
  );
}

function ExportForm({
  onClose,
  onStarted,
}: {
  onClose: () => void;
  onStarted: (id: string) => void;
}) {
  const t = useTranslations("taxInvoices");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const formatMoney = useFormatMoney();
  const [range, setRange] = useState(() => rangePreset("lastMonth"));
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ message: string; code: string } | null>(null);

  const pending = useAllRows("/v1/tax/invoices", {
    filters: { status: "pending", dateFrom: toDate(range.start), dateTo: toDate(range.end) },
  });
  const summary = useMemo(() => {
    const totals = new Map<string, { dpp: Decimal; ppn: Decimal }>();
    const missing = new Set<string>();
    for (const invoice of pending.rows) {
      const sum = totals.get(invoice.currency) ?? { dpp: new Decimal(0), ppn: new Decimal(0) };
      totals.set(invoice.currency, {
        dpp: sum.dpp.plus(invoice.dpp),
        ppn: sum.ppn.plus(invoice.ppn),
      });
      if (!invoice.customerTaxId) missing.add(invoice.customerName);
    }
    return { totals: [...totals.entries()], missing: [...missing] };
  }, [pending.rows]);
  const count = pending.rows.length;
  const ready = pending.isComplete;

  async function start() {
    setSubmitting(true);
    setError(null);
    const result = await createTaxExport(
      { startDate: toDate(range.start), endDate: toDate(range.end), format: "coretax" },
      idempotencyKey,
    );
    setSubmitting(false);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setError({ message: errorMessage(result), code: result.code });
      return;
    }
    await invalidateResource(queryClient, "/v1/tax/invoices");
    onStarted(result.data.id);
  }

  return (
    <div className="space-y-5">
      {error && (
        <Alert>
          {error.message}
          {error.code === "pkp_required" && (
            <>
              {" "}
              <Link href="/settings/tax" className="font-medium underline">
                {t("openTaxProfile")}
              </Link>
            </>
          )}
        </Alert>
      )}
      <RangeControls start={range.start} end={range.end} onChange={setRange} />

      <div
        className="rounded-xl bg-zinc-50 p-4 ring-1 ring-zinc-200 ring-inset dark:bg-white/5 dark:ring-white/10"
        aria-live="polite"
      >
        {!ready ? (
          <p className="flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
            <Spinner className="size-4" />
            {t("exportChecking")}
          </p>
        ) : count === 0 ? (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{t("exportNothing")}</p>
        ) : (
          <div className="space-y-1 text-sm">
            <p className="font-medium text-zinc-900 dark:text-white">
              {t("exportCount", { count })}
            </p>
            {summary.totals.map(([currency, sum]) => (
              <p key={currency} className="text-zinc-600 tabular-nums dark:text-zinc-400">
                {t("exportTotals", {
                  dpp: formatMoney(sum.dpp, currency),
                  ppn: formatMoney(sum.ppn, currency),
                })}
              </p>
            ))}
          </div>
        )}
      </div>

      {ready && summary.missing.length > 0 && (
        <Alert tone="info">
          {t("exportMissingTaxId", {
            count: summary.missing.length,
            names: summary.missing.slice(0, 3).join(", "),
          })}
        </Alert>
      )}

      <DialogActions>
        <Button variant="secondary" onClick={onClose} disabled={submitting}>
          {tc("cancel")}
        </Button>
        <Button onClick={start} loading={submitting} disabled={!ready || count === 0}>
          {t("exportSubmit")}
        </Button>
      </DialogActions>
    </div>
  );
}

function Progress({
  id,
  onClose,
  onRetry,
}: {
  id: string;
  onClose: () => void;
  onRetry: () => void;
}) {
  const t = useTranslations("taxInvoices");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const queryClient = useQueryClient();
  const query = useApiQuery(
    "/v1/tax/exports/{id}",
    { id },
    (request) => sdk.tax.getTaxExport(request),
    {
      refetchInterval: (q) => (q.state.data?.status === "pending" || !q.state.data ? 1500 : false),
    },
  );
  const data = query.data;
  const refreshed = useRef(false);

  useEffect(() => {
    if (data?.status === "ready" && !refreshed.current) {
      refreshed.current = true;
      invalidateResource(queryClient, "/v1/tax/invoices");
    }
  }, [data?.status, queryClient]);

  if (data?.status === "failed" || query.isError) {
    return (
      <div className="space-y-5">
        <Alert>{data?.error || t("exportFailed")}</Alert>
        <DialogActions>
          <Button variant="secondary" onClick={onClose}>
            {t("close")}
          </Button>
          <Button onClick={onRetry}>{t("exportRetry")}</Button>
        </DialogActions>
      </div>
    );
  }

  if (data?.status === "ready") {
    return (
      <div className="space-y-5">
        <div className="bg-accent-50 text-accent-900 ring-accent-200 dark:bg-accent-500/10 dark:text-accent-200 dark:ring-accent-500/20 flex items-start gap-3 rounded-xl p-4 ring-1 ring-inset">
          <CheckCircleIcon aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
          <div className="text-sm">
            <p className="font-medium">{t("exportReady", { count: data.invoiceCount })}</p>
            <p className="mt-0.5">
              {t("exportRange", { start: formatDay(data.startDate), end: formatDay(data.endDate) })}
              {data.expiresAt && (
                <>
                  {" · "}
                  {t("exportExpires", {
                    date: format.dateTime(new Date(data.expiresAt), {
                      dateStyle: "medium",
                      timeStyle: "short",
                    }),
                  })}
                </>
              )}
            </p>
          </div>
        </div>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-zinc-600 dark:text-zinc-400">
          <li>{t("exportStep1")}</li>
          <li>{t("exportStep2")}</li>
        </ol>
        <DialogActions>
          <Button variant="secondary" onClick={onClose}>
            {t("close")}
          </Button>
          {data.downloadUrl && (
            <a
              href={data.downloadUrl}
              rel="noopener noreferrer"
              className={buttonStyles("primary")}
            >
              <ArrowDownTrayIcon aria-hidden="true" className="size-5" />
              {t("exportDownload")}
            </a>
          )}
        </DialogActions>
      </div>
    );
  }

  return (
    <div className="space-y-5 py-4 text-center" aria-live="polite">
      <Spinner className="text-brand-600 mx-auto size-8" />
      <div>
        <p className="text-sm font-medium text-zinc-900 dark:text-white">{t("exportBuilding")}</p>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{t("exportBuildingBody")}</p>
      </div>
    </div>
  );
}
