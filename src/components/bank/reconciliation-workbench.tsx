"use client";

import {
  ArrowUturnLeftIcon,
  CheckBadgeIcon,
  CheckCircleIcon,
  LinkIcon,
} from "@heroicons/react/24/outline";
import { keepPreviousData, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Card, EmptyState, QueryError } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { invalidateOperations } from "@/lib/api/invalidate";
import {
  completeReconciliation,
  matchStatementLine,
  unmatchStatementLine,
} from "@/lib/api/operations-api";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useAllRows, useCursorList } from "@/lib/api/use-cursor-list";
import { type StatementLine, matchHref, useBankAccount } from "@/lib/bank";
import { dec } from "@/lib/finance";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useDocActions } from "@/lib/use-doc-actions";
import { MatchDialog } from "./match-dialog";

type Filter = "todo" | "matched" | "all";

/**
 * The reconciliation workbench: statement lines on the left, book records still missing from the
 * statement on the right, and the running difference on top. Complete it once everything is
 * matched and the difference is zero.
 */
export function ReconciliationWorkbench({
  accountId,
  reconciliationId,
  statementHint = "",
}: {
  accountId: string;
  reconciliationId: string;
  /** Statement id from the import step, so matched lines stay visible after a reload. */
  statementHint?: string;
}) {
  const t = useTranslations("bank.workbench");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const queryClient = useQueryClient();
  const account = useBankAccount(accountId);
  const recs = useCursorList("/v1/bank/reconciliations", {
    limit: 100,
    filters: { bankAccountId: accountId },
  });
  const reconciliation = recs.rows.find((row) => row.id === reconciliationId);
  const report = useApiQuery(
    "/v1/reports/bank-reconciliation",
    { reconciliationId: reconciliationId },
    (request) => sdk.reports.getBankReconciliationReport(request),
    { placeholderData: keepPreviousData },
  );
  const { run, busy } = useDocActions();
  const [filter, setFilter] = useState<Filter>("todo");
  const [matching, setMatching] = useState<StatementLine | null>(null);
  const [completing, setCompleting] = useState(false);

  const data = report.data;
  const currency = account.data?.currency ?? "IDR";
  const statementIds = useMemo(() => {
    const ids = new Set<string>();
    if (statementHint) ids.add(statementHint);
    for (const line of data?.unmatchedStatementLines ?? []) ids.add(line.statementId);
    return [...ids];
  }, [statementHint, data?.unmatchedStatementLines]);

  if (account.isPending || recs.isPending || report.isPending) {
    return (
      <div
        aria-busy="true"
        className="h-[32rem] animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (account.isError || recs.isError || report.isError || !data) {
    return (
      <div className="space-y-6">
        <BackLink href={`/accounting/bank/${encodeURIComponent(accountId)}`}>{t("back")}</BackLink>
        <Card>
          <QueryError
            error={account.error ?? recs.error ?? report.error}
            onRetry={() => {
              account.refetch();
              recs.refetch();
              report.refetch();
            }}
          />
        </Card>
      </div>
    );
  }

  const completed = reconciliation?.status === "completed";
  const unmatched = data.unmatchedStatementLines.length;
  const difference = dec(data.difference);
  const ready = unmatched === 0 && difference.isZero();

  async function afterChange() {
    await invalidateOperations(queryClient);
    await queryClient.invalidateQueries({ queryKey: ["get"] });
  }

  async function confirmSuggestion(line: StatementLine) {
    const targets = line.matches.map((match) => ({
      type: match.type,
      id: match.id,
      amount: line.matches.length > 1 ? match.amount : undefined,
    }));
    const result = await run(`match:${line.id}`, (key) =>
      matchStatementLine(line.id, { targets }, key),
    );
    if (!result.ok) return;
    await afterChange();
    toast.success(t("confirmedToast"));
  }

  async function unmatch(line: StatementLine) {
    const result = await run(`unmatch:${line.id}`, (key) => unmatchStatementLine(line.id, key));
    if (!result.ok) return;
    await afterChange();
    toast.success(t("unmatchedToast"));
  }

  return (
    <div className="space-y-6">
      <BackLink href={`/accounting/bank/${encodeURIComponent(accountId)}`}>
        {account.data.name}
      </BackLink>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">
              {t("title")}
            </h1>
            <Badge tone={completed ? "success" : "warning"}>
              {t(completed ? "completed" : "inProgress")}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {formatDay(data.periodStart)} – {formatDay(data.periodEnd)} · {account.data.name}
          </p>
        </div>
        {!completed && (
          <Button onClick={() => setCompleting(true)} disabled={!ready}>
            <CheckBadgeIcon aria-hidden="true" className="size-5" />
            {t("complete")}
          </Button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("statementBalance")}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">
            {formatMoney(data.statementBalance, currency)}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("bookBalance")}</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">
            {formatMoney(data.bookBalance, currency)}
          </p>
        </Card>
        <Card
          className={clsx(
            "p-5 ring-2",
            difference.isZero()
              ? "ring-accent-300 dark:ring-accent-500/40"
              : "ring-danger-300 dark:ring-danger-500/40",
          )}
        >
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("difference")}</p>
          <p
            className={clsx(
              "mt-1 text-2xl font-semibold tracking-tight tabular-nums",
              difference.isZero()
                ? "text-accent-700 dark:text-accent-400"
                : "text-danger-700 dark:text-danger-400",
            )}
          >
            {formatMoney(difference, currency)}
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {difference.isZero() ? t("differenceZero") : t("differenceNote")}
          </p>
        </Card>
      </div>

      {!completed && !ready && (
        <Alert tone="info">
          {unmatched > 0 ? t("remainingLines", { count: unmatched }) : t("remainingDifference")}
        </Alert>
      )}
      {completed && <Alert tone="info">{t("lockedNote")}</Alert>}

      <div className="grid gap-6 xl:grid-cols-5">
        <section className="space-y-3 xl:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
              {t("statementLines")}
            </h2>
            <SegmentedControl
              label={t("filter")}
              value={filter}
              onChange={setFilter}
              options={[
                { value: "todo", label: unmatched > 0 ? `${t("todo")} (${unmatched})` : t("todo") },
                { value: "matched", label: t("matched") },
                { value: "all", label: t("all") },
              ]}
            />
          </div>
          {statementIds.length === 0 ? (
            <Card>
              <EmptyState
                icon={CheckCircleIcon}
                title={t("allMatched")}
                description={t("allMatchedBody")}
              />
            </Card>
          ) : (
            statementIds.map((id) => (
              <StatementLines
                key={id}
                statementId={id}
                filter={filter}
                currency={currency}
                completed={completed}
                busy={busy}
                onMatch={setMatching}
                onConfirm={confirmSuggestion}
                onUnmatch={unmatch}
              />
            ))
          )}
        </section>

        <section className="space-y-3 xl:col-span-2">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("bookItems")}</h2>
          <Card className="divide-y divide-zinc-200 dark:divide-white/10">
            {data.unreconciledBookItems.length === 0 ? (
              <p className="px-6 py-5 text-sm text-zinc-500 dark:text-zinc-400">
                {t("noBookItems")}
              </p>
            ) : (
              data.unreconciledBookItems.map((item) => (
                <div
                  key={`${item.type}:${item.id}`}
                  className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm"
                >
                  <div className="min-w-0">
                    <Link
                      href={matchHref(item.type, item.id)}
                      className="hover:text-brand-700 dark:hover:text-brand-400 font-medium text-zinc-900 hover:underline dark:text-white"
                    >
                      {t(`types.${item.type}`)}
                    </Link>
                    <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                      {formatDay(item.date)}
                      {item.description ? ` · ${item.description}` : ""}
                    </p>
                  </div>
                  <span className="font-medium text-zinc-900 tabular-nums dark:text-white">
                    {formatMoney(dec(item.amount).abs(), currency)}
                  </span>
                </div>
              ))
            )}
          </Card>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("bookItemsNote")}</p>
        </section>
      </div>

      {matching && (
        <MatchDialog
          line={matching}
          items={data.unreconciledBookItems}
          currency={currency}
          onClose={() => setMatching(null)}
        />
      )}
      <ConfirmDialog
        open={completing}
        onClose={() => setCompleting(false)}
        title={t("completeTitle")}
        description={t("completeBody")}
        confirmLabel={t("completeSubmit")}
        onConfirm={async () => {
          const result = await run("complete", (key) =>
            completeReconciliation(reconciliationId, key),
          );
          if (!result.ok) return false;
          await afterChange();
          toast.success(t("completedToast"));
          return true;
        }}
      />
    </div>
  );
}

function StatementLines({
  statementId,
  filter,
  currency,
  completed,
  busy,
  onMatch,
  onConfirm,
  onUnmatch,
}: {
  statementId: string;
  filter: Filter;
  currency: string;
  completed: boolean;
  busy: string | null;
  onMatch: (line: StatementLine) => void;
  onConfirm: (line: StatementLine) => void;
  onUnmatch: (line: StatementLine) => void;
}) {
  const t = useTranslations("bank.workbench");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const list = useAllRows("/v1/bank/statements/{id}/lines", { pathParams: { id: statementId } });
  const rows = list.rows.filter((line) =>
    filter === "all"
      ? true
      : filter === "matched"
        ? line.matchStatus === "matched"
        : line.matchStatus !== "matched",
  );

  return (
    <Card className="divide-y divide-zinc-200 overflow-hidden dark:divide-white/10">
      {list.isPending ? (
        <div aria-busy="true" className="h-24 animate-pulse" />
      ) : list.isError ? (
        <QueryError error={list.error} onRetry={() => list.refetch()} />
      ) : rows.length === 0 ? (
        <p className="px-6 py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
          {t(filter === "matched" ? "noMatched" : "nothingToDo")}
        </p>
      ) : (
        rows.map((line) => {
          const amount = dec(line.amount);
          const working = busy === `match:${line.id}` || busy === `unmatch:${line.id}`;
          return (
            <div
              key={line.id}
              className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-medium text-zinc-900 dark:text-white">
                    {line.description}
                  </p>
                  {line.matchStatus === "suggested" && <Badge tone="brand">{t("suggested")}</Badge>}
                  {line.matchStatus === "matched" && (
                    <Badge tone="success">{t("matchedBadge")}</Badge>
                  )}
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {formatDay(line.date)}
                  {line.reference ? ` · ${line.reference}` : ""}
                </p>
                {line.matches.length > 0 && (
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-600 dark:text-zinc-300">
                    <LinkIcon aria-hidden="true" className="size-3.5 text-zinc-400" />
                    {line.matches.map((match) => (
                      <Link
                        key={`${match.type}:${match.id}`}
                        href={matchHref(match.type, match.id)}
                        className="hover:text-brand-700 dark:hover:text-brand-400 font-medium hover:underline"
                      >
                        {t(`types.${match.type}`)} ·{" "}
                        {formatMoney(dec(match.amount).abs(), currency)}
                      </Link>
                    ))}
                  </p>
                )}
              </div>
              <p
                className={clsx(
                  "text-sm font-semibold tabular-nums sm:w-36 sm:text-right",
                  amount.isNegative()
                    ? "text-danger-700 dark:text-danger-400"
                    : "text-accent-700 dark:text-accent-400",
                )}
              >
                {amount.isPositive() ? "+" : ""}
                {formatMoney(amount, currency)}
              </p>
              {!completed && (
                <div className="flex gap-2 sm:w-44 sm:justify-end">
                  {line.matchStatus === "suggested" && (
                    <>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={working}
                        onClick={() => onMatch(line)}
                      >
                        {t("change")}
                      </Button>
                      <Button size="sm" loading={working} onClick={() => onConfirm(line)}>
                        {t("confirm")}
                      </Button>
                    </>
                  )}
                  {line.matchStatus === "unmatched" && (
                    <Button size="sm" onClick={() => onMatch(line)}>
                      <LinkIcon aria-hidden="true" className="size-4" />
                      {t("match")}
                    </Button>
                  )}
                  {line.matchStatus === "matched" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      loading={working}
                      onClick={() => onUnmatch(line)}
                    >
                      <ArrowUturnLeftIcon aria-hidden="true" className="size-4" />
                      {t("unmatch")}
                    </Button>
                  )}
                </div>
              )}
            </div>
          );
        })
      )}
    </Card>
  );
}
