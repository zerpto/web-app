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
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useDocActions } from "@/lib/use-doc-actions";

/** One cash transfer: immutable once posted, reversed with a void. */
export function CashTransferDetail({ id }: { id: string }) {
  const t = useTranslations("cashTransfers");
  const c = useCrumbs();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const queryClient = useQueryClient();
  const actions = useDocActions();
  const transfer = useCashTransfer(id);
  const { byId: cashAccounts } = useCashAccounts();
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

      <Section.Wrapper>
        <Section>
          <Section.Content className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
            <DetailMeta label={t("from")}>{from ? cashAccountLabel(from) : "…"}</DetailMeta>
            <DetailMeta label={t("to")}>{to ? cashAccountLabel(to) : "…"}</DetailMeta>
            <DetailMeta label={t("amount")}>{formatMoney(tr.amount, tr.currency)}</DetailMeta>
            <DetailMeta label={t("date")}>{formatDay(tr.transferDate)}</DetailMeta>
            {tr.reference && <DetailMeta label={t("referenceLabel")}>{tr.reference}</DetailMeta>}
            {tr.notes && <DetailMeta label={t("notes")}>{tr.notes}</DetailMeta>}
          </Section.Content>
        </Section>

        <Section>
          <Section.Content>
            <Link
              href={`/accounting/journal/${encodeURIComponent(tr.journalEntryId)}`}
              className="text-brand-700 dark:text-brand-400 text-sm font-medium hover:underline"
            >
              {t("viewJournal")}
            </Link>
          </Section.Content>
        </Section>
      </Section.Wrapper>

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
