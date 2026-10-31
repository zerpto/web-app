"use client";

import { ArrowUturnLeftIcon } from "@heroicons/react/20/solid";
import { useQueryClient } from "@tanstack/react-query";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button, buttonStyles } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { QueryError } from "@/components/ui/page";
import { reverseJournalEntry } from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { accountLabel, useAccounts } from "@/lib/finance";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { entryTotal } from "./journal-page";
import { JournalBadge } from "./status-badges";
import { DetailMeta, DetailSection } from "@/components/ui/detail";

/** Where a journal entry's source document lives; `list` sources have no detail page by id. */
const sourceHref = {
  ar_invoice: { href: "/sales/invoices" },
  ar_payment: { href: "/sales/payments" },
  ap_invoice: { href: "/purchases/bills" },
  ap_payment: { href: "/purchases/payments" },
  income: { href: "/sales/income" },
  expense: { href: "/purchases/expenses" },
  goods_receipt: { href: "/purchases/receipts", list: true },
  delivery: { href: "/sales/deliveries", list: true },
  stock_adjustment: { href: "/inventory/adjustments", list: true },
  bank_adjustment: { href: "/accounting/bank", list: true },
  cash_transfer: { href: "/accounting/transfers", list: true },
  credit_card_payment: { href: "/accounting/bank", list: true },
  asset_depreciation: { href: "/accounting/depreciation", list: true },
  asset_disposal: { href: "/accounting/assets" },
  tax_withholding: { href: "/accounting/withholdings", list: true },
  purchase_return: { href: "/purchases/bills", list: true },
  ap_credit_note: { href: "/purchases/bills", list: true },
  ap_credit_note_refund: { href: "/purchases/bills", list: true },
} as const;

/** GET /v1/gl/journal-entries/{id} with reverse. */
export function JournalDetail({ id }: { id: string }) {
  const t = useTranslations("journal");
  const tc = useTranslations("common");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { byId: accounts } = useAccounts();
  const [reversing, setReversing] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const entry = useApiQuery("/v1/gl/journal-entries/{id}", { id }, (request) =>
    sdk.journal.getJournalEntry(request),
  );

  if (entry.isPending) {
    return (
      <div
        className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
        aria-busy="true"
      />
    );
  }
  if (entry.isError) {
    return (
      <div className="space-y-3">
        <DetailSection>
          <QueryError error={entry.error} onRetry={() => entry.refetch()} />
        </DetailSection>
      </div>
    );
  }

  const data = entry.data;
  const total = entryTotal(data);
  const target = data.source !== "manual" && data.sourceId ? sourceHref[data.source] : null;
  const source =
    target && data.sourceId
      ? "list" in target
        ? target.href
        : `${target.href}/${encodeURIComponent(data.sourceId)}`
      : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-white">
              {t("detailTitle", { number: data.number })}
            </h1>
            <JournalBadge status={data.status} />
          </div>
          <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">{data.description}</p>
        </div>
        <div className="flex shrink-0 gap-3">
          {source && (
            <Link href={source} className={buttonStyles("secondary")}>
              {t("openSource")}: {t(`sources.${data.source}`)}
            </Link>
          )}
          {/* Only manual entries can be reversed here; the rest are corrected through their document. */}
          {data.status === "posted" && data.source === "manual" && (
            <Button variant="secondary" onClick={() => setReversing(true)}>
              <ArrowUturnLeftIcon aria-hidden="true" className="size-5" />
              {t("reverse")}
            </Button>
          )}
        </div>
      </div>

      {data.status === "reversed" && <Alert tone="info">{t("reversalNote")}</Alert>}

      <DetailSection>
        <dl className="grid gap-x-6 gap-y-3 py-3 pr-(--gutter) pl-(--row-start) sm:grid-cols-4">
          <DetailMeta label={tc("date")}>{formatDay(data.date)}</DetailMeta>
          <DetailMeta label={t("source")}>{t(`sources.${data.source}`)}</DetailMeta>
          <DetailMeta label={t("currency")}>{data.currency}</DetailMeta>
          <DetailMeta label={t("amount")}>{formatMoney(total, data.currency)}</DetailMeta>
        </dl>
        <div className="overflow-x-auto border-t border-zinc-200 dark:border-white/10">
          <table className="min-w-full text-sm">
            <thead className="bg-zinc-50 text-left text-xs text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
              <tr>
                <th
                  scope="col"
                  className="px-3 py-2 font-medium first:pl-(--row-start) last:pr-(--gutter)"
                >
                  {t("line")}
                </th>
                <th
                  scope="col"
                  className="px-3 py-2 text-right font-medium first:pl-(--row-start) last:pr-(--gutter)"
                >
                  {t("debit")}
                </th>
                <th
                  scope="col"
                  className="px-3 py-2 text-right font-medium first:pl-(--row-start) last:pr-(--gutter)"
                >
                  {t("credit")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
              {data.lines.map((line, index) => {
                const account = accounts.get(line.accountId);
                return (
                  <tr key={index}>
                    <td className="px-3 py-2 first:pl-(--row-start) last:pr-(--gutter)">
                      <Link
                        href={`/accounting/journal?account=${line.accountId}`}
                        className="hover:text-brand-700 dark:hover:text-brand-400 font-medium text-zinc-900 hover:underline dark:text-white"
                      >
                        {account ? accountLabel(account) : line.accountId}
                      </Link>
                      {line.description && (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {line.description}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right text-zinc-900 tabular-nums first:pl-(--row-start) last:pr-(--gutter) dark:text-white">
                      {!new Decimal(line.debit).isZero()
                        ? formatMoney(line.debit, data.currency)
                        : ""}
                    </td>
                    <td className="px-3 py-2 text-right text-zinc-900 tabular-nums first:pl-(--row-start) last:pr-(--gutter) dark:text-white">
                      {!new Decimal(line.credit).isZero()
                        ? formatMoney(line.credit, data.currency)
                        : ""}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="border-t border-zinc-200 bg-zinc-50/60 font-semibold dark:border-white/10 dark:bg-white/[0.02]">
              <tr>
                <td className="px-3 py-2 first:pl-(--row-start) last:pr-(--gutter)">
                  {tc("total")}
                </td>
                <td className="px-3 py-2 text-right tabular-nums first:pl-(--row-start) last:pr-(--gutter)">
                  {formatMoney(total, data.currency)}
                </td>
                <td className="px-3 py-2 text-right tabular-nums first:pl-(--row-start) last:pr-(--gutter)">
                  {formatMoney(total, data.currency)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </DetailSection>

      <ConfirmDialog
        open={reversing}
        onClose={() => setReversing(false)}
        title={t("reverseTitle", { number: data.number })}
        description={t("reverseBody")}
        confirmLabel={t("reverseSubmit")}
        onConfirm={async () => {
          const result = await reverseJournalEntry(id, idempotencyKey);
          if (!result.ok) {
            if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
            toast.error(errorMessage(result));
            return false;
          }
          await invalidateResource(queryClient, "/v1/gl/journal-entries", "/v1/reports");
          toast.success(t("reversed", { number: result.data.number }));
          router.push(`/accounting/journal/${encodeURIComponent(result.data.id)}`);
          return true;
        }}
      />
    </div>
  );
}
