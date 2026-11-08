"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { FileAttachment } from "@zerpto/sdk";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { TextLink } from "@/components/ui/text-link";
import { Button } from "@/components/ui/button";
import { Can } from "@/components/ui/can";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DetailMeta, Section } from "@/components/ui/detail";
import { PageContainer, PageHeader, QueryError } from "@/components/ui/page";
import { NotePane, ReceiptSplit } from "@/components/orders/receipt-parts";
import { cancelCashTransfer, postCashTransfer, voidCashTransfer } from "@/lib/api/operations-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useCrumbs } from "@/lib/breadcrumbs";
import { cashAccountLabel, useCashAccounts, useCashTransfer } from "@/lib/cash";
import { accountLabel, useAccounts } from "@/lib/finance";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useDocActions } from "@/lib/use-doc-actions";
import { transferFee } from "@/lib/validations/operations";
import { CashTransferStatusBadge } from "./cash-transfer-status";
import { TransferFlow, type FeeBorneBy } from "./transfer-flow";

/**
 * One cash transfer: immutable once posted, reversed with a void. Laid out like a bill: the transfer
 * proof on the left, read-only, the facts and the money flow beside it; without a proof the sections
 * run the full width.
 */
export function CashTransferDetail({ id }: { id: string }) {
  const t = useTranslations("cashTransfers");
  const tc = useTranslations("common");
  const c = useCrumbs();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const queryClient = useQueryClient();
  const actions = useDocActions();
  const transfer = useCashTransfer(id);
  const { byId: cashAccounts } = useCashAccounts();
  const { byId: ledger } = useAccounts();
  const [confirming, setConfirming] = useState<"cancel" | "void" | null>(null);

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

  async function act(name: "post" | "cancel" | "void") {
    const call = { post: postCashTransfer, cancel: cancelCashTransfer, void: voidCashTransfer }[
      name
    ];
    const result = await actions.run(name, (key) => call(id, key));
    if (!result.ok) return false;
    await invalidateResource(
      queryClient,
      "/v1/cash/transfers",
      "/v1/cash/accounts",
      "/v1/gl/journal-entries",
      "/v1/reports",
    );
    toast.success(t(`actionDone.${name}`));
    return true;
  }

  const sections = (
    <>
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
            <DetailMeta label={t("feeAccount")}>{ledgerLabel(tr.feeAccountId) ?? "…"}</DetailMeta>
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
            {tr.reference && <DetailMeta label={t("referenceLabel")}>{tr.reference}</DetailMeta>}
            {tr.notes && (
              <DetailMeta label={t("notes")} className="col-span-2 sm:col-span-3">
                <span className="whitespace-pre-line">{tr.notes}</span>
              </DetailMeta>
            )}
          </Section.Content>
        </Section>
      )}
      <Section title={t("flow.title")}>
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
            tr.journalEntryId ? (
              <TextLink
                href={`/accounting/journal/${encodeURIComponent(tr.journalEntryId)}`}
                className="text-sm font-medium"
              >
                {t("viewJournal")}
              </TextLink>
            ) : tr.status === "draft" ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("draftJournalNote")}</p>
            ) : undefined
          }
        />
      </Section>
    </>
  );

  return (
    <PageContainer>
      <PageHeader
        title={t("detailTitle", { date: formatDay(tr.transferDate) })}
        description={formatMoney(tr.amount, tr.currency)}
        crumbs={[...c.nav("/accounting/transfers"), { label: formatDay(tr.transferDate) }]}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <CashTransferStatusBadge status={tr.status} />
            <Can>
              {tr.status === "draft" && (
                <>
                  <TextLink
                    href={`/accounting/transfers/${encodeURIComponent(id)}/edit`}
                    variant="secondary"
                  >
                    {tc("edit")}
                  </TextLink>
                  <Button variant="danger" onClick={() => setConfirming("cancel")}>
                    {t("cancelTransfer")}
                  </Button>
                  <Button loading={actions.busy === "post"} onClick={() => act("post")}>
                    {t("postTransfer")}
                  </Button>
                </>
              )}
              {tr.status === "posted" && (
                <Button variant="danger" onClick={() => setConfirming("void")}>
                  {t("voidTransfer")}
                </Button>
              )}
            </Can>
          </div>
        }
      />

      {tr.attachment ? (
        <ReceiptSplit pane={<TransferProofPane proof={tr.attachment} />}>{sections}</ReceiptSplit>
      ) : (
        <Section.Wrapper>{sections}</Section.Wrapper>
      )}

      <ConfirmDialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        title={t(confirming === "void" ? "voidTitle" : "cancelTitle")}
        description={t(confirming === "void" ? "voidBody" : "cancelBody")}
        confirmLabel={t(confirming === "void" ? "voidTransfer" : "cancelTransfer")}
        onConfirm={() => act(confirming === "void" ? "void" : "cancel")}
      />
    </PageContainer>
  );
}

/** The transfer proof in the left pane, read-only: images and PDFs shown in place. */
function TransferProofPane({ proof }: { proof: FileAttachment }) {
  const t = useTranslations("cashTransfers");
  return (
    <NotePane
      title={t("proof.label")}
      subtitle={t("proof.viewHint")}
      file={{
        name: proof.filename,
        size: proof.size,
        type: proof.contentType,
        url: proof.downloadUrl,
      }}
    />
  );
}
