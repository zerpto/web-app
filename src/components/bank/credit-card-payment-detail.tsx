"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Button, buttonStyles } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DetailMeta, Section } from "@/components/ui/detail";
import { PageContainer, PageHeader, QueryError } from "@/components/ui/page";
import { invalidateResource } from "@/lib/api/invalidate";
import {
  cancelCreditCardPayment,
  postCreditCardPayment,
  voidCreditCardPayment,
} from "@/lib/api/operations-api";
import { useCrumbs } from "@/lib/breadcrumbs";
import {
  cashAccountLabel,
  useCashAccounts,
  useCreditCardPayment,
  useCreditCards,
} from "@/lib/cash";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useDocActions } from "@/lib/use-doc-actions";
import { CreditCardPaymentStatusBadge } from "./credit-card-payment-status";

/** One credit card payment: a draft can be edited, cancelled or posted; a posted one can be voided. */
export function CreditCardPaymentDetail({ id }: { id: string }) {
  const t = useTranslations("creditCardPayments");
  const tc = useTranslations("common");
  const c = useCrumbs();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const queryClient = useQueryClient();
  const actions = useDocActions();
  const payment = useCreditCardPayment(id);
  const { byId: cards } = useCreditCards();
  const { byId: cashAccounts } = useCashAccounts();
  const [confirming, setConfirming] = useState<"cancel" | "void" | null>(null);

  if (payment.isPending) {
    return (
      <div
        aria-busy="true"
        className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (payment.isError) {
    return (
      <PageContainer>
        <Section>
          <QueryError error={payment.error} onRetry={() => payment.refetch()} />
        </Section>
      </PageContainer>
    );
  }
  const p = payment.data!;
  const card = cards.get(p.creditCardId);
  const cash = cashAccounts.get(p.cashAccountId);

  async function act(name: "post" | "cancel" | "void") {
    const call = {
      post: postCreditCardPayment,
      cancel: cancelCreditCardPayment,
      void: voidCreditCardPayment,
    }[name];
    const result = await actions.run(name, (key) => call(id, key));
    if (!result.ok) return false;
    await invalidateResource(
      queryClient,
      "/v1/credit-cards",
      "/v1/cash/accounts",
      "/v1/gl/journal-entries",
      "/v1/reports",
    );
    toast.success(t(`actionDone.${name}`));
    return true;
  }

  return (
    <PageContainer>
      <PageHeader
        title={t("detailTitle", { date: formatDay(p.paymentDate) })}
        description={formatMoney(p.amount, p.currency)}
        crumbs={[...c.nav("/accounting/credit-card-payments"), { label: formatDay(p.paymentDate) }]}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <CreditCardPaymentStatusBadge status={p.status} />
            {p.status === "draft" && (
              <>
                <Link
                  href={`/accounting/credit-card-payments/${encodeURIComponent(id)}/edit`}
                  className={buttonStyles("secondary")}
                >
                  {tc("edit")}
                </Link>
                <Button variant="secondary" onClick={() => setConfirming("cancel")}>
                  {t("cancelPayment")}
                </Button>
                <Button loading={actions.busy === "post"} onClick={() => act("post")}>
                  {t("postPayment")}
                </Button>
              </>
            )}
            {p.status === "posted" && (
              <Button variant="secondary" onClick={() => setConfirming("void")}>
                {t("voidPayment")}
              </Button>
            )}
          </div>
        }
      />

      <Section.Wrapper>
        <Section title={t("paymentSection")}>
          <Section.Content className="grid grid-cols-2 gap-x-6 gap-y-3 pt-0 sm:grid-cols-4">
            <DetailMeta label={t("card")}>{card?.name ?? "…"}</DetailMeta>
            <DetailMeta label={t("cashAccount")}>{cash ? cashAccountLabel(cash) : "…"}</DetailMeta>
            <DetailMeta label={t("amount")}>{formatMoney(p.amount, p.currency)}</DetailMeta>
            <DetailMeta label={t("date")}>{formatDay(p.paymentDate)}</DetailMeta>
          </Section.Content>
        </Section>

        {(p.reference || p.notes) && (
          <Section title={t("referenceSection")}>
            <Section.Content className="grid grid-cols-2 gap-x-6 gap-y-3 pt-0 sm:grid-cols-4">
              {p.reference && <DetailMeta label={t("reference")}>{p.reference}</DetailMeta>}
              {p.notes && (
                <DetailMeta label={t("notes")} className="col-span-2 sm:col-span-3">
                  <span className="whitespace-pre-line">{p.notes}</span>
                </DetailMeta>
              )}
            </Section.Content>
          </Section>
        )}

        <Section>
          <Section.Content className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {p.journalEntryId ? (
              <Link
                href={`/accounting/journal/${encodeURIComponent(p.journalEntryId)}`}
                className="text-brand-700 dark:text-brand-400 text-sm font-medium hover:underline"
              >
                {t("viewJournal")}
              </Link>
            ) : p.status === "draft" ? (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">{t("draftNote")}</p>
            ) : null}
            <Link
              href="/accounting/credit-cards"
              className="text-sm font-medium text-zinc-700 hover:underline dark:text-zinc-300"
            >
              {t("openCard")}
            </Link>
          </Section.Content>
        </Section>
      </Section.Wrapper>

      <ConfirmDialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        title={t(confirming === "void" ? "voidTitle" : "cancelTitle")}
        description={t(confirming === "void" ? "voidBody" : "cancelBody")}
        confirmLabel={t(confirming === "void" ? "voidPayment" : "cancelPayment")}
        onConfirm={() => act(confirming === "void" ? "void" : "cancel")}
      />
    </PageContainer>
  );
}
