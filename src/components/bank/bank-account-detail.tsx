"use client";

import { PencilSquareIcon, PlusIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { DetailSection } from "@/components/ui/detail";
import { EmptyState, QueryError } from "@/components/ui/page";
import { TextField } from "@/components/ui/text-field";
import { invalidateResource } from "@/lib/api/invalidate";
import { createReconciliation } from "@/lib/api/operations-api";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { accountLabel, dec, useAccounts } from "@/lib/finance";
import { rangePreset, toDate, useFormatDay, useFormatMoney } from "@/lib/format";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import {
  type BankReconciliation,
  type BankStatement,
  maskAccountNumber,
  useBankAccount,
} from "@/lib/bank";
import { BankAccountDialog } from "./bank-accounts-page";
import { ImportedStatement, StatementUploader } from "./statement-uploader";

/** One bank account: import statements, start a reconciliation, and see past ones. */
export function BankAccountDetail({ id }: { id: string }) {
  const t = useTranslations("bank");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const account = useBankAccount(id);
  const { byId: ledger } = useAccounts();
  const [editing, setEditing] = useState(false);
  const [imported, setImported] = useState<BankStatement | null>(null);
  const [starting, setStarting] = useState(false);
  const [startKey, setStartKey] = useState(newIdempotencyKey);
  const [manual, setManual] = useState(false);
  const list = useCursorList("/v1/bank/reconciliations", { filters: { bankAccountId: id } });
  const inProgress = list.rows.find((row) => row.status === "in_progress");

  if (account.isPending) {
    return (
      <div
        aria-busy="true"
        className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (account.isError) {
    return (
      <div className="space-y-3">
        <BackLink href="/accounting/bank">{t("title")}</BackLink>
        <DetailSection>
          <QueryError error={account.error} onRetry={() => account.refetch()} />
        </DetailSection>
      </div>
    );
  }
  const a = account.data;
  const gl = ledger.get(a.glAccountId);

  async function startFromStatement(statement: BankStatement) {
    setStarting(true);
    const result = await createReconciliation(
      {
        bankAccountId: id,
        periodStart: statement.periodStart,
        periodEnd: statement.periodEnd,
        statementId: statement.id,
      },
      startKey,
    );
    setStarting(false);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setStartKey(newIdempotencyKey());
      toast.error(errorMessage(result));
      return;
    }
    await invalidateResource(queryClient, "/v1/bank");
    router.push(
      `/accounting/bank/${encodeURIComponent(id)}/reconcile/${encodeURIComponent(result.data.id)}?statement=${encodeURIComponent(statement.id)}`,
    );
  }

  const columns: Column<BankReconciliation>[] = [
    {
      id: "period",
      header: t("period"),
      cell: (row) => (
        <Link
          href={`/accounting/bank/${encodeURIComponent(id)}/reconcile/${encodeURIComponent(row.id)}`}
          className="hover:text-brand-700 dark:hover:text-brand-400 font-medium text-zinc-900 hover:underline dark:text-white"
        >
          {formatDay(row.periodStart, "short")} – {formatDay(row.periodEnd, "short")}
        </Link>
      ),
    },
    {
      id: "statement",
      header: t("statementBalance"),
      align: "right",
      hideBelow: "md",
      cell: (row) => formatMoney(row.statementBalance, a.currency),
    },
    {
      id: "book",
      header: t("bookBalance"),
      align: "right",
      hideBelow: "md",
      cell: (row) => formatMoney(row.bookBalance, a.currency),
    },
    {
      id: "difference",
      header: t("difference"),
      align: "right",
      cell: (row) => (
        <span
          className={clsx(
            "font-medium",
            dec(row.difference).isZero()
              ? "text-accent-700 dark:text-accent-400"
              : "text-danger-700 dark:text-danger-400",
          )}
        >
          {formatMoney(row.difference, a.currency)}
        </span>
      ),
    },
    {
      id: "status",
      header: t("status"),
      cell: (row) => (
        <Badge tone={row.status === "completed" ? "success" : "warning"}>
          {t(`recStatus.${row.status}`)}
        </Badge>
      ),
    },
    {
      id: "completed",
      header: t("completedOn"),
      hideBelow: "lg",
      cell: (row) => (row.completedAt ? formatDay(row.completedAt) : "—"),
    },
  ];

  return (
    <div className="space-y-3">
      <BackLink href="/accounting/bank">{t("title")}</BackLink>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-white">
              {a.name}
            </h1>
            {a.status === "archived" && <Badge>{t("archived")}</Badge>}
          </div>
          <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
            {a.bankName} · {maskAccountNumber(a.accountNumber)} · {a.currency}
            {gl ? ` · ${accountLabel(gl)}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setEditing(true)}>
            <PencilSquareIcon aria-hidden="true" className="size-5" />
            {t("edit")}
          </Button>
        </div>
      </div>

      {inProgress && (
        <div
          role="status"
          className="bleed border-danger-200 bg-danger-50/60 dark:bg-danger-500/10 dark:border-danger-500/20 flex flex-col gap-3 border-y py-2.5 pr-(--gutter) pl-(--row-start) sm:flex-row sm:items-center"
        >
          <div className="flex-1 text-sm">
            <p className="font-semibold text-zinc-900 dark:text-white">{t("inProgressTitle")}</p>
            <p className="mt-0.5 text-zinc-600 dark:text-zinc-300">
              {t("inProgressBody", {
                start: formatDay(inProgress.periodStart),
                end: formatDay(inProgress.periodEnd),
              })}
            </p>
          </div>
          <Link
            href={`/accounting/bank/${encodeURIComponent(id)}/reconcile/${encodeURIComponent(inProgress.id)}`}
            className="bg-brand-600 hover:bg-brand-700 inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm"
          >
            {t("continue")}
          </Link>
        </div>
      )}

      {imported ? (
        <ImportedStatement
          statement={imported}
          currency={a.currency}
          starting={starting}
          onStart={() => startFromStatement(imported)}
          onDismiss={() => setImported(null)}
        />
      ) : (
        a.status === "active" && <StatementUploader account={a} onImported={setImported} />
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
            {t("reconciliations")}
          </h2>
          {!inProgress && a.status === "active" && (
            <Button variant="secondary" size="sm" onClick={() => setManual(true)}>
              <PlusIcon aria-hidden="true" className="size-4" />
              {t("newReconciliation")}
            </Button>
          )}
        </div>
        <DataTable
          list={list}
          columns={columns}
          rowKey={(row) => row.id}
          empty={
            <EmptyState
              icon={PlusIcon}
              title={t("noReconciliations")}
              description={t("noReconciliationsBody")}
            />
          }
        />
      </section>

      {editing && <BankAccountDialog account={a} onClose={() => setEditing(false)} />}
      {manual && <NewReconciliationDialog accountId={id} onClose={() => setManual(false)} />}
    </div>
  );
}

/** Start a reconciliation for a period whose statement was imported earlier. */
function NewReconciliationDialog({
  accountId,
  onClose,
}: {
  accountId: string;
  onClose: () => void;
}) {
  const t = useTranslations("bank");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const preset = rangePreset("lastMonth");
  const [start, setStart] = useState(preset.start);
  const [end, setEnd] = useState(preset.end);
  const [key, setKey] = useState(newIdempotencyKey);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setPending(true);
    setError(null);
    const result = await createReconciliation(
      { bankAccountId: accountId, periodStart: toDate(start), periodEnd: toDate(end) },
      key,
    );
    setPending(false);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setKey(newIdempotencyKey());
      setError(errorMessage(result));
      return;
    }
    await invalidateResource(queryClient, "/v1/bank");
    router.push(
      `/accounting/bank/${encodeURIComponent(accountId)}/reconcile/${encodeURIComponent(result.data.id)}`,
    );
  }

  return (
    <Dialog
      open
      onClose={pending ? () => {} : onClose}
      title={t("newReconciliation")}
      description={t("newReconciliationBody")}
    >
      <div className="space-y-4">
        {error && <Alert>{error}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={t("periodStart")}
            type="date"
            value={start}
            max={end}
            onChange={(e) => setStart(e.target.value)}
          />
          <TextField
            label={t("periodEnd")}
            type="date"
            value={end}
            min={start}
            onChange={(e) => setEnd(e.target.value)}
          />
        </div>
        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            {tc("cancel")}
          </Button>
          <Button onClick={submit} loading={pending} disabled={!start || !end}>
            {t("startReconciliation")}
          </Button>
        </DialogActions>
      </div>
    </Dialog>
  );
}
