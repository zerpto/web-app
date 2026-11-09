"use client";

import { ArrowUturnLeftIcon } from "@heroicons/react/20/solid";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { TextLink } from "@/components/ui/text-link";
import { Button } from "@/components/ui/button";
import { Can } from "@/components/ui/can";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PageContainer, PageHeader, QueryError } from "@/components/ui/page";
import { reverseJournalEntry } from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useCrumbs } from "@/lib/breadcrumbs";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { accountLabel, useAccounts } from "@/lib/finance";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { entryTotal, journalSourceHref } from "./journal-page";
import { JournalBadge } from "./status-badges";
import { DetailMeta, Section, detailStyles } from "@/components/ui/detail";

/** GET /v1/gl/journal-entries/{id} with reverse. */
export function JournalDetail({ id }: { id: string }) {
  const t = useTranslations("journal");
  const tc = useTranslations("common");
  const c = useCrumbs();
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
      <PageContainer>
        <Section>
          <div aria-busy="true" className="h-96 animate-pulse bg-zinc-100 dark:bg-white/5" />
        </Section>
      </PageContainer>
    );
  }
  if (entry.isError) {
    return (
      <PageContainer>
        <Section>
          <QueryError error={entry.error} onRetry={() => entry.refetch()} />
        </Section>
      </PageContainer>
    );
  }

  const data = entry.data;
  const total = entryTotal(data);
  const source = journalSourceHref(data);

  return (
    <PageContainer>
      <PageHeader
        title={t("detailTitle", { number: data.number })}
        description={data.description}
        crumbs={[...c.nav("/accounting/journal"), { label: data.number }]}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <JournalBadge status={data.status} />
            {source && (
              <TextLink href={source} variant="secondary">
                {t("openSource")}: {t(`sources.${data.source}`)}
              </TextLink>
            )}
            {/* Only manual entries can be reversed here; the rest are corrected through their document. */}
            {data.status === "posted" && data.source === "manual" && (
              <Can>
                <Button variant="secondary" onClick={() => setReversing(true)}>
                  <ArrowUturnLeftIcon aria-hidden="true" className="size-5" />
                  {t("reverse")}
                </Button>
              </Can>
            )}
          </div>
        }
      />

      {data.status === "reversed" && (
        <div
          role="status"
          className="bleed border-brand-200 bg-brand-50 text-brand-900 dark:border-brand-500/30 dark:bg-brand-500/10 dark:text-brand-100 mb-3 border-y py-2.5 pr-(--gutter) pl-(--row-start) text-sm"
        >
          {t("reversalNote")}
        </div>
      )}

      <Section.Wrapper>
        <Section>
          <dl className={clsx(detailStyles.grid, "sm:grid-cols-4")}>
            <DetailMeta label={tc("date")}>{formatDay(data.date)}</DetailMeta>
            <DetailMeta label={t("source")}>{t(`sources.${data.source}`)}</DetailMeta>
            <DetailMeta label={t("currency")}>{data.currency}</DetailMeta>
            <DetailMeta label={t("amount")}>{formatMoney(total, data.currency)}</DetailMeta>
          </dl>
        </Section>

        <Section>
          <div className="overflow-x-auto">
            <table className="min-w-full text-[13px]">
              <thead className="bg-zinc-50 text-left text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
                <tr>
                  <th scope="col" className={detailStyles.th}>
                    {t("line")}
                  </th>
                  <th scope="col" className={clsx(detailStyles.th, "text-right")}>
                    {t("debit")}
                  </th>
                  <th scope="col" className={clsx(detailStyles.th, "text-right")}>
                    {t("credit")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
                {data.lines.map((line, index) => {
                  const account = accounts.get(line.accountId);
                  return (
                    <tr key={index}>
                      <td className={clsx(detailStyles.td, "first:pl-(--row-start)")}>
                        <TextLink
                          href={`/accounting/journal?account=${line.accountId}`}
                          className="font-medium"
                        >
                          {account ? accountLabel(account) : line.accountId}
                        </TextLink>
                        {line.description && (
                          <p className="text-xs text-zinc-500 dark:text-zinc-400">
                            {line.description}
                          </p>
                        )}
                      </td>
                      <td
                        className={clsx(
                          detailStyles.td,
                          "text-right text-zinc-900 tabular-nums dark:text-white",
                        )}
                      >
                        {!new Decimal(line.debit).isZero()
                          ? formatMoney(line.debit, data.currency)
                          : ""}
                      </td>
                      <td
                        className={clsx(
                          detailStyles.td,
                          "text-right text-zinc-900 tabular-nums dark:text-white",
                        )}
                      >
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
                  <td className={clsx(detailStyles.td, "first:pl-(--row-start)")}>{tc("total")}</td>
                  <td className={clsx(detailStyles.td, "text-right tabular-nums")}>
                    {formatMoney(total, data.currency)}
                  </td>
                  <td className={clsx(detailStyles.td, "text-right tabular-nums")}>
                    {formatMoney(total, data.currency)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Section>
      </Section.Wrapper>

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
    </PageContainer>
  );
}
