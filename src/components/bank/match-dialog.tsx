"use client";

import type { BankReconciliationReport } from "@zerpto/sdk";
import { LinkIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { ComboboxField } from "@/components/ui/combobox-field";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { invalidateOperations } from "@/lib/api/invalidate";
import { matchStatementLine } from "@/lib/api/operations-api";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { accountOptions, dec, useAccounts } from "@/lib/finance";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import type { BankMatchTarget, StatementLine } from "@/lib/bank";

export type BookItem = BankReconciliationReport["unreconciledBookItems"][number];
const itemKey = (item: BookItem) => `${item.type}:${item.id}`;

/**
 * Match one statement line: tick the payments / journal entries it settles, and book whatever is
 * left (a bank fee, interest) to a ledger account. Amounts must add up to the line. Mount only
 * while open.
 */
export function MatchDialog({
  line,
  items,
  currency,
  onClose,
}: {
  line: StatementLine;
  items: BookItem[];
  currency: string;
  onClose: () => void;
}) {
  const t = useTranslations("bank.match");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const { accounts } = useAccounts();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [accountId, setAccountId] = useState("");
  const [key, setKey] = useState(newIdempotencyKey);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lineAmount = dec(line.amount);
  const sign = lineAmount.isNegative() ? -1 : 1;
  /** Payments and entries carry a magnitude; they settle the line in the line's direction. */
  const signed = (item: BookItem) => dec(item.amount).abs().times(sign);

  const sorted = useMemo(
    () =>
      [...items].sort((a, b) => {
        const exact = (item: BookItem) => (dec(item.amount).abs().equals(lineAmount.abs()) ? 0 : 1);
        if (exact(a) !== exact(b)) return exact(a) - exact(b);
        const gap = (item: BookItem) => Math.abs(item.date.getTime() - line.date.getTime());
        return gap(a) - gap(b);
      }),
    [items, lineAmount, line.date],
  );
  const picked = sorted.filter((item) => selected.has(itemKey(item)));
  const pickedTotal = picked.reduce((sum, item) => sum.plus(signed(item)), new Decimal(0));
  const remaining = lineAmount.minus(pickedTotal);
  const needsAdjustment = !remaining.isZero();
  const accountChoices = useMemo(() => accountOptions(accounts), [accounts]);
  const canSubmit =
    picked.length > 0 || accountId !== "" ? (needsAdjustment ? accountId !== "" : true) : false;

  function toggle(item: BookItem, on: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      if (on) next.add(itemKey(item));
      else next.delete(itemKey(item));
      return next;
    });
  }

  async function submit() {
    setPending(true);
    setError(null);
    const targets: BankMatchTarget[] = picked.map((item) => ({
      type: item.type,
      id: item.id,
      // A single record settles the whole line; several need their own share.
      amount: picked.length === 1 && !needsAdjustment ? undefined : signed(item).toFixed(2),
    }));
    if (needsAdjustment) {
      targets.push({
        type: "adjustment",
        accountId: accountId,
        amount: picked.length === 0 ? undefined : remaining.toFixed(2),
      });
    }
    const result = await matchStatementLine(line.id, { targets }, key);
    setPending(false);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setKey(newIdempotencyKey());
      setError(errorMessage(result));
      return;
    }
    await invalidateOperations(queryClient);
    await queryClient.invalidateQueries({ queryKey: ["get"] });
    toast.success(t("matchedToast"));
    onClose();
  }

  return (
    <Dialog
      open
      onClose={pending ? () => {} : onClose}
      icon={LinkIcon}
      title={t("title")}
      description={t("body")}
      size="lg"
    >
      <div className="space-y-5">
        {error && <Alert>{error}</Alert>}

        <div className="rounded-xl bg-zinc-50 p-4 ring-1 ring-zinc-200 ring-inset dark:bg-white/5 dark:ring-white/10">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-zinc-900 dark:text-white">
                {line.description}
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {formatDay(line.date)}
                {line.reference ? ` · ${line.reference}` : ""}
              </p>
            </div>
            <p
              className={clsx(
                "text-lg font-semibold tabular-nums",
                lineAmount.isNegative()
                  ? "text-danger-700 dark:text-danger-400"
                  : "text-accent-700 dark:text-accent-400",
              )}
            >
              {formatMoney(lineAmount, currency)}
            </p>
          </div>
        </div>

        <fieldset>
          <legend className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            {t("records")}
          </legend>
          {sorted.length === 0 ? (
            <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">{t("noRecords")}</p>
          ) : (
            <ul className="mt-2 max-h-64 divide-y divide-zinc-200 overflow-y-auto rounded-xl ring-1 ring-zinc-200 ring-inset dark:divide-white/10 dark:ring-white/10">
              {sorted.map((item, index) => {
                const exact = dec(item.amount).abs().equals(lineAmount.abs());
                return (
                  <li key={itemKey(item)} className="flex items-center gap-3 px-4 py-3">
                    <CheckboxField
                      checked={selected.has(itemKey(item))}
                      onChange={(on) => toggle(item, on)}
                      label={
                        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span className="font-medium text-zinc-900 dark:text-white">
                            {t(`types.${item.type}`)}
                          </span>
                          <span>{formatDay(item.date)}</span>
                          {item.description && (
                            <span className="max-w-48 truncate">{item.description}</span>
                          )}
                          {exact && index === 0 && <Badge tone="success">{t("bestMatch")}</Badge>}
                        </span>
                      }
                    />
                    <span className="ml-auto text-sm font-medium text-zinc-900 tabular-nums dark:text-white">
                      {formatMoney(dec(item.amount).abs(), currency)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </fieldset>

        <div
          role="status"
          className={clsx(
            "rounded-xl p-4 text-sm ring-1 ring-inset",
            needsAdjustment
              ? "bg-danger-50/60 ring-danger-200 dark:bg-danger-500/10 dark:ring-danger-500/20"
              : "bg-accent-50/60 ring-accent-200 dark:bg-accent-500/10 dark:ring-accent-500/20",
          )}
        >
          <div className="flex justify-between gap-4">
            <span className="text-zinc-600 dark:text-zinc-300">{t("selected")}</span>
            <span className="font-medium text-zinc-900 tabular-nums dark:text-white">
              {formatMoney(pickedTotal, currency)}
            </span>
          </div>
          <div className="mt-1 flex justify-between gap-4">
            <span className="text-zinc-600 dark:text-zinc-300">
              {needsAdjustment ? t("remaining") : t("balanced")}
            </span>
            <span className="font-semibold text-zinc-900 tabular-nums dark:text-white">
              {formatMoney(remaining, currency)}
            </span>
          </div>
        </div>

        {needsAdjustment && (
          <ComboboxField
            label={t("adjustmentAccount")}
            hint={t("adjustmentHint", { amount: formatMoney(remaining, currency) })}
            value={accountId}
            onChange={setAccountId}
            options={accountChoices}
            placeholder={t("adjustmentPlaceholder")}
            emptyText={tc("noResults")}
          />
        )}

        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            {tc("cancel")}
          </Button>
          <Button onClick={submit} loading={pending} disabled={!canSubmit}>
            {t("submit")}
          </Button>
        </DialogActions>
      </div>
    </Dialog>
  );
}
