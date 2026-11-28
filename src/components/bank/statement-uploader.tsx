"use client";

import {
  ArrowUpTrayIcon,
  CheckCircleIcon,
  DocumentTextIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { useFormatter, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { invalidateResource } from "@/lib/api/invalidate";
import { uploadBankStatement } from "@/lib/api/operations-api";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import type { BankStatement, CashAccount } from "@/lib/cash";

type Format = "csv" | "mt940";

/** MT940 files usually end in .sta, .mt940 or .txt; everything else is treated as CSV. */
function guessFormat(name: string): Format {
  return /\.(sta|mt940|940|txt)$/i.test(name) ? "mt940" : "csv";
}

/**
 * Drag-and-drop (or browse) a bank statement and import it. Calls `onImported` with the new
 * statement so the page can offer the next step. Parse errors name the row that failed.
 */
export function StatementUploader({
  account,
  onImported,
}: {
  account: CashAccount;
  onImported: (statement: BankStatement) => void;
}) {
  const t = useTranslations("bank.upload");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const format = useFormatter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState<Format>("csv");
  const [dragging, setDragging] = useState(false);
  const [key, setKey] = useState(newIdempotencyKey);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function choose(next: File | null) {
    setFile(next);
    setError(null);
    setKey(newIdempotencyKey());
    if (next) setKind(guessFormat(next.name));
  }

  async function submit() {
    if (!file) return;
    setPending(true);
    setError(null);
    const result = await uploadBankStatement(account.id, file, kind, key);
    setPending(false);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setKey(newIdempotencyKey());
      setError(errorMessage(result));
      return;
    }
    await invalidateResource(queryClient, "/v1/bank");
    setFile(null);
    onImported(result.data);
  }

  return (
    <Card className="p-6">
      <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("title")}</h2>
      <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
        {t("body", { account: account.name })}
      </p>

      <div className="mt-4 space-y-4">
        {error && <Alert>{error}</Alert>}

        <label
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            choose(event.dataTransfer.files[0] ?? null);
          }}
          className={clsx(
            "focus-within:outline-brand-600 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors focus-within:outline-2 focus-within:outline-offset-2",
            dragging
              ? "border-brand-500 bg-brand-50/60 dark:border-brand-400 dark:bg-brand-500/10"
              : "border-zinc-300 hover:border-zinc-400 hover:bg-zinc-50 dark:border-white/15 dark:hover:bg-white/5",
          )}
        >
          <input
            ref={input}
            type="file"
            accept=".csv,.sta,.mt940,.940,.txt,text/csv,text/plain"
            className="sr-only"
            onChange={(event) => choose(event.target.files?.[0] ?? null)}
          />
          {file ? (
            <>
              <DocumentTextIcon
                aria-hidden="true"
                className="text-brand-600 dark:text-brand-400 size-8"
              />
              <span className="text-sm font-medium text-zinc-900 dark:text-white">{file.name}</span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                {format.number(Math.max(1, Math.round(file.size / 1024)))} KB
              </span>
            </>
          ) : (
            <>
              <ArrowUpTrayIcon aria-hidden="true" className="size-8 text-zinc-400" />
              <span className="text-sm font-medium text-zinc-900 dark:text-white">{t("drop")}</span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">{t("formats")}</span>
            </>
          )}
        </label>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <SegmentedControl
            label={t("format")}
            value={kind}
            onChange={setKind}
            options={[
              { value: "csv", label: t("csv") },
              { value: "mt940", label: t("mt940") },
            ]}
          />
          <div className="flex gap-3">
            {file && (
              <Button variant="ghost" onClick={() => choose(null)} disabled={pending}>
                <XMarkIcon aria-hidden="true" className="size-5" />
                {t("clear")}
              </Button>
            )}
            <Button onClick={submit} loading={pending} disabled={!file}>
              {pending ? t("importing") : t("import")}
            </Button>
          </div>
        </div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("hint")}</p>
      </div>
    </Card>
  );
}

/** Result panel shown right after a successful import. */
export function ImportedStatement({
  statement,
  currency,
  starting,
  onStart,
  onDismiss,
}: {
  statement: BankStatement;
  currency: string;
  starting: boolean;
  onStart: () => void;
  onDismiss: () => void;
}) {
  const t = useTranslations("bank.upload");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const left = statement.lineCount - statement.matchedCount;

  return (
    <div
      role="status"
      className="bg-accent-50/60 ring-accent-200 dark:bg-accent-500/10 dark:ring-accent-500/20 rounded-2xl p-6 ring-1 ring-inset"
    >
      <div className="flex items-start gap-4">
        <CheckCircleIcon
          aria-hidden="true"
          className="text-accent-600 dark:text-accent-400 size-7 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-zinc-900 dark:text-white">{t("doneTitle")}</h3>
          <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-300">
            {statement.filename} · {formatDay(statement.periodStart)} –{" "}
            {formatDay(statement.periodEnd)}
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-xs text-zinc-500 dark:text-zinc-400">{t("lines")}</dt>
              <dd className="mt-0.5 font-semibold text-zinc-900 tabular-nums dark:text-white">
                {statement.lineCount}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500 dark:text-zinc-400">{t("autoMatched")}</dt>
              <dd className="mt-0.5 font-semibold text-zinc-900 tabular-nums dark:text-white">
                {statement.matchedCount}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500 dark:text-zinc-400">{t("opening")}</dt>
              <dd className="mt-0.5 font-semibold text-zinc-900 tabular-nums dark:text-white">
                {formatMoney(statement.openingBalance, currency)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500 dark:text-zinc-400">{t("closing")}</dt>
              <dd className="mt-0.5 font-semibold text-zinc-900 tabular-nums dark:text-white">
                {formatMoney(statement.closingBalance, currency)}
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-zinc-700 dark:text-zinc-300">
            {t("next", { count: left })}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button onClick={onStart} loading={starting}>
              {t("start")}
            </Button>
            <Button variant="ghost" onClick={onDismiss} disabled={starting}>
              {t("later")}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
