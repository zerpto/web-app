"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DetailMeta, Section } from "@/components/ui/detail";
import { PageContainer, PageHeader, QueryError } from "@/components/ui/page";
import { voidCashTransfer } from "@/lib/api/operations-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useCrumbs } from "@/lib/breadcrumbs";
import { cashAccountLabel, useCashAccounts, useCashTransfer } from "@/lib/cash";
import { accountLabel, useAccounts } from "@/lib/finance";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useDocActions } from "@/lib/use-doc-actions";
import { transferFee } from "@/lib/validations/operations";
import { TransferFlow, type FeeBorneBy } from "./transfer-flow";

/**
 * One cash transfer: immutable once posted, reversed with a void. Laid out like the form: the facts
 * on the left, the money flow and its journal entry on the right.
 */
export function CashTransferDetail({ id }: { id: string }) {
  const t = useTranslations("cashTransfers");
  const c = useCrumbs();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const queryClient = useQueryClient();
  const actions = useDocActions();
  const transfer = useCashTransfer(id);
  const { byId: cashAccounts } = useCashAccounts();
  const { byId: ledger } = useAccounts();
  const [confirming, setConfirming] = useState(false);

  if (transfer.isPending) {
    return (
      <div
        aria-busy="true"
        className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (transfer.isError) {
    return (
      <PageContainer>
        <Section>
          <QueryError error={transfer.error} onRetry={() => transfer.refetch()} />
        </Section>
      </PageContainer>
    );
  }
  const tr = transfer.data!;
  const from = cashAccounts.get(tr.fromCashAccountId);
  const to = cashAccounts.get(tr.toCashAccountId);
  const fee = tr.feeAmount ? transferFee(tr.feeAmount) : null;
  const feeBorneBy = (tr.feeBorneBy ?? "source") as FeeBorneBy;
  const ledgerLabel = (id: string | null | undefined) => {
    const account = id ? ledger.get(id) : undefined;
    return account ? accountLabel(account) : undefined;
  };

  async function onVoid() {
    const result = await actions.run("void", (key) => voidCashTransfer(id, key));
    if (!result.ok) return false;
    await invalidateResource(
      queryClient,
      "/v1/cash/transfers",
      "/v1/cash/accounts",
      "/v1/gl/journal-entries",
      "/v1/reports",
    );
    toast.success(t("voidedToast"));
    return true;
  }

  return (
    <PageContainer>
      <PageHeader
        title={t("detailTitle", { date: formatDay(tr.transferDate) })}
        description={formatMoney(tr.amount, tr.currency)}
        crumbs={[...c.nav("/accounting/transfers"), { label: formatDay(tr.transferDate) }]}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <Badge tone={tr.status === "posted" ? "success" : "neutral"}>
              {t(`status.${tr.status}`)}
            </Badge>
            {tr.status === "posted" && (
              <Button variant="secondary" onClick={() => setConfirming(true)}>
                {t("voidTransfer")}
              </Button>
            )}
          </div>
        }
      />

      <div className="grid gap-y-3 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,26rem)] lg:gap-x-(--gutter)">
        <Section.Wrapper className="min-w-0 lg:*:mr-0 lg:*:border-r lg:*:border-r-zinc-300 dark:lg:*:border-r-white/20">
          <Section title={t("transferSection")}>
            <Section.Content className="grid grid-cols-2 gap-x-6 gap-y-3 pt-0 sm:grid-cols-4">
              <DetailMeta label={t("from")}>{from ? cashAccountLabel(from) : "…"}</DetailMeta>
              <DetailMeta label={t("to")}>{to ? cashAccountLabel(to) : "…"}</DetailMeta>
              <DetailMeta label={t("amount")}>{formatMoney(tr.amount, tr.currency)}</DetailMeta>
              <DetailMeta label={t("date")}>{formatDay(tr.transferDate)}</DetailMeta>
            </Section.Content>
          </Section>

          <Section title={t("feeSection")}>
            {fee ? (
              <Section.Content className="grid grid-cols-2 gap-x-6 gap-y-3 pt-0 sm:grid-cols-4">
                <DetailMeta label={t("feeAmount")}>
                  {formatMoney(tr.feeAmount!, tr.currency)}
                </DetailMeta>
                <DetailMeta label={t("feeAccount")}>
                  {ledgerLabel(tr.feeAccountId) ?? "…"}
                </DetailMeta>
                <DetailMeta label={t("feeBorneBy")} className="col-span-2">
                  {t(`borneBy.${feeBorneBy}`)}
                </DetailMeta>
              </Section.Content>
            ) : (
              <Section.Content className="pt-0 text-sm text-zinc-500 dark:text-zinc-400">
                {t("flow.noFee")}
              </Section.Content>
            )}
          </Section>

          {(tr.reference || tr.notes) && (
            <Section title={t("referenceSection")}>
              <Section.Content className="grid grid-cols-2 gap-x-6 gap-y-3 pt-0 sm:grid-cols-4">
                {tr.reference && (
                  <DetailMeta label={t("referenceLabel")}>{tr.reference}</DetailMeta>
                )}
                {tr.notes && (
                  <DetailMeta label={t("notes")} className="col-span-2 sm:col-span-3">
                    <span className="whitespace-pre-line">{tr.notes}</span>
                  </DetailMeta>
                )}
              </Section.Content>
            </Section>
          )}
        </Section.Wrapper>

        <div className="lg:sticky lg:top-0 lg:self-start">
          <Section
            title={t("flow.title")}
            className="lg:ml-0 lg:border-l lg:border-l-zinc-300 lg:[--row-start:var(--gutter)] dark:lg:border-l-white/20"
          >
            <TransferFlow
              from={from && cashAccountLabel(from)}
              to={to && cashAccountLabel(to)}
              amount={tr.amount}
              currency={tr.currency}
              fee={fee}
              feeBorneBy={feeBorneBy}
              feeAccount={ledgerLabel(tr.feeAccountId)}
              fromLedger={ledgerLabel(from?.glAccountId)}
              toLedger={ledgerLabel(to?.glAccountId)}
              footer={
                <Link
                  href={`/accounting/journal/${encodeURIComponent(tr.journalEntryId)}`}
                  className="text-brand-700 dark:text-brand-400 text-sm font-medium hover:underline"
                >
                  {t("viewJournal")}
                </Link>
              }
            />
          </Section>
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={t("voidTitle")}
        description={t("voidBody")}
        confirmLabel={t("voidTransfer")}
        onConfirm={onVoid}
      />
    </PageContainer>
  );
}
