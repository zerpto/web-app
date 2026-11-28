"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import clsx from "clsx";
import { toast } from "sonner";
import { TextLink } from "@/components/ui/text-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Can } from "@/components/ui/can";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PageContainer, PageHeader, QueryError } from "@/components/ui/page";
import { cancelExpense, postExpense, voidExpense } from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useCrumbs } from "@/lib/breadcrumbs";
import { accountLabel, taxLabel, useAccounts, useTaxRates, useTenantTimezone } from "@/lib/finance";
import { cashAccountLabel, useCashAccounts } from "@/lib/cash";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useDocActions } from "@/lib/use-doc-actions";
import { PartyName, useParty } from "./lookups";
import { useExpense } from "./expense-lookups";
import { ExpenseStatusBadge } from "./status-badges";
import { EvidenceGrid, NotePane } from "@/components/orders/receipt-parts";
import { DetailMeta, detailStyles, Section } from "@/components/ui/detail";

/** One expense: payee, lines, totals, attachments, and the draft → posted / cancelled / void actions. */
export function ExpenseDetail({ id }: { id: string }) {
  const t = useTranslations("expenses");
  const tc = useTranslations("common");
  const c = useCrumbs();
  const format = useFormatter();
  const { timeZone } = useTenantTimezone();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const queryClient = useQueryClient();
  const actions = useDocActions();
  const expense = useExpense(id);
  const { byId: accounts } = useAccounts();
  const { byId: cashAccounts } = useCashAccounts();
  const { byId: taxRates } = useTaxRates();
  const party = useParty("ap", expense.data?.vendorId ?? undefined);
  const [confirming, setConfirming] = useState<"cancel" | "void" | null>(null);

  if (expense.isPending) {
    return (
      <div
        aria-busy="true"
        className="h-[32rem] animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (expense.isError) {
    return (
      <PageContainer>
        <Section>
          <QueryError error={expense.error} onRetry={() => expense.refetch()} />
        </Section>
      </PageContainer>
    );
  }
  const exp = expense.data!;
  const bank = cashAccounts.get(exp.paidVia.cashAccountId ?? "");

  async function act(name: "post" | "cancel" | "void") {
    const call = { post: postExpense, cancel: cancelExpense, void: voidExpense }[name];
    const result = await actions.run(name, (key) => call(id, key));
    if (!result.ok) return false;
    await invalidateResource(queryClient, "/v1/expenses", "/v1/gl/journal-entries", "/v1/reports");
    toast.success(t(`actionDone.${name}`));
    return true;
  }

  // The receipt and payment proof each get their own pane beside the sections; without either the
  // sections run the full width of the page, under the left menu, like any other detail page.
  const receipt = exp.attachments.find((file) => file.kind === "receipt") ?? null;
  const proofs = exp.attachments.filter((file) => file.kind === "payment_proof");
  const fullBleed = receipt === null && proofs.length === 0;

  const sections = (
    <>
      <Section.Right
        title={exp.vendorId ? (party.data?.name ?? "…") : (exp.payeeName ?? t("noPayee"))}
        fullBleed={fullBleed}
      >
        <Section.Right.Content className="pt-0" fullBleed={fullBleed}>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm lg:grid-cols-4">
            <DetailMeta label={t("expenseDate")}>
              {format.dateTime(exp.expensedAt, {
                dateStyle: "medium",
                timeStyle: "medium",
                timeZone,
              })}
            </DetailMeta>
            <DetailMeta label={t("currency")}>{exp.currency}</DetailMeta>
            <DetailMeta label={t("methodLabel")}>
              {exp.method ? <Badge>{t(`methods.${exp.method}`)}</Badge> : "—"}
            </DetailMeta>
            <DetailMeta label={t("paidFrom")}>{bank ? cashAccountLabel(bank) : "—"}</DetailMeta>
            {exp.reference && <DetailMeta label={t("referenceLabel")}>{exp.reference}</DetailMeta>}
            {exp.vendorId && (
              <DetailMeta label={t("vendor")}>
                <TextLink href={`/purchases/vendors/${encodeURIComponent(exp.vendorId)}`}>
                  <PartyName kind="ap" id={exp.vendorId} />
                </TextLink>
              </DetailMeta>
            )}
          </dl>
        </Section.Right.Content>
      </Section.Right>

      <Section.Right title={t("lines")} fullBleed={fullBleed}>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200 text-[13px] dark:divide-white/10">
            <thead className="bg-zinc-50 text-left text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
              <tr>
                <th scope="col" className={clsx(fullBleed && "pl-(--row-start)", detailStyles.th)}>
                  {t("lineDescription")}
                </th>
                <th scope="col" className={clsx(detailStyles.th, "text-right")}>
                  {t("quantity")}
                </th>
                <th
                  scope="col"
                  className={clsx(detailStyles.th, "hidden text-right sm:table-cell")}
                >
                  {t("unitPrice")}
                </th>
                <th scope="col" className={clsx(detailStyles.th, "hidden md:table-cell")}>
                  {t("tax")}
                </th>
                <th scope="col" className={clsx(detailStyles.th, "text-right")}>
                  {t("lineTotal")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
              {exp.lines.map((line) => {
                const rate = line.taxRateId ? taxRates.get(line.taxRateId) : undefined;
                const account = accounts.get(line.accountId);
                return (
                  <tr key={line.id}>
                    <td className={clsx(fullBleed && "pl-(--row-start)", detailStyles.td)}>
                      <p className="text-zinc-900 dark:text-white">{line.description}</p>
                      {account && (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {accountLabel(account)}
                        </p>
                      )}
                    </td>
                    <td
                      className={clsx(
                        detailStyles.td,
                        "text-right text-zinc-600 tabular-nums dark:text-zinc-300",
                      )}
                    >
                      {format.number(Number(line.quantity))}
                    </td>
                    <td
                      className={clsx(
                        detailStyles.td,
                        "hidden text-right text-zinc-600 tabular-nums sm:table-cell dark:text-zinc-300",
                      )}
                    >
                      {formatMoney(line.unitPrice, exp.currency)}
                    </td>
                    <td
                      className={clsx(
                        detailStyles.td,
                        "hidden text-zinc-600 md:table-cell dark:text-zinc-300",
                      )}
                    >
                      {rate ? taxLabel(rate) : "—"}
                    </td>
                    <td
                      className={clsx(
                        detailStyles.td,
                        "text-right font-medium text-zinc-900 tabular-nums dark:text-white",
                      )}
                    >
                      {formatMoney(line.lineTotal, exp.currency)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <Section.Right.Content
          fullBleed={fullBleed}
          className="flex flex-col gap-4 border-t border-zinc-200 bg-zinc-50/60 sm:flex-row sm:justify-between dark:border-white/10 dark:bg-white/[0.02]"
        >
          <div className="max-w-sm text-sm">
            {exp.notes && (
              <>
                <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                  {t("notes")}
                </p>
                <p className="mt-1 whitespace-pre-line text-zinc-700 dark:text-zinc-300">
                  {exp.notes}
                </p>
              </>
            )}
          </div>
          <dl className="w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <dt>{t("subtotal")}</dt>
              <dd className="tabular-nums">{formatMoney(exp.subtotal, exp.currency)}</dd>
            </div>
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <dt>{t("taxTotal")}</dt>
              <dd className="tabular-nums">{formatMoney(exp.taxTotal, exp.currency)}</dd>
            </div>
            <div className="flex justify-between border-t border-zinc-200 pt-3 text-base font-semibold text-zinc-900 dark:border-white/10 dark:text-white">
              <dt>{t("total")}</dt>
              <dd className="tabular-nums">{formatMoney(exp.total, exp.currency)}</dd>
            </div>
          </dl>
        </Section.Right.Content>
      </Section.Right>

      {exp.journalEntryId && (
        <Section.Right fullBleed={fullBleed}>
          <Section.Right.Content fullBleed={fullBleed}>
            <TextLink
              href={`/accounting/journal/${encodeURIComponent(exp.journalEntryId)}`}
              className="text-sm font-medium"
            >
              {t("viewJournal")}
            </TextLink>
          </Section.Right.Content>
        </Section.Right>
      )}
    </>
  );

  return (
    <PageContainer>
      <PageHeader
        title={exp.number}
        description={`${exp.vendorId ? (party.data?.name ?? "…") : (exp.payeeName ?? "…")} · ${formatDay(exp.expenseDate)}`}
        crumbs={[...c.nav("/purchases/expenses"), { label: exp.number }]}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <ExpenseStatusBadge status={exp.status} />
            <Can>
              {exp.status === "draft" && (
                <>
                  <TextLink
                    href={`/purchases/expenses/${encodeURIComponent(id)}/edit`}
                    variant="secondary"
                  >
                    {tc("edit")}
                  </TextLink>
                  <Button variant="danger" onClick={() => setConfirming("cancel")}>
                    {t("cancelExpense")}
                  </Button>
                  <Button loading={actions.busy === "post"} onClick={() => act("post")}>
                    {t("confirmExpense")}
                  </Button>
                </>
              )}
              {exp.status === "posted" && (
                <Button variant="danger" onClick={() => setConfirming("void")}>
                  {t("voidExpense")}
                </Button>
              )}
            </Can>
          </div>
        }
      />

      {receipt || proofs.length > 0 ? (
        <div className="grid gap-y-3 lg:grid-cols-[minmax(22rem,30rem)_minmax(0,1fr)] lg:gap-x-(--gutter)">
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-y-3 lg:sticky lg:top-0">
            {receipt && (
              <Section.Left>
                <NotePane
                  compact
                  video
                  title={t("receiptTitle")}
                  subtitle={t("receiptSubtitle")}
                  file={{
                    name: receipt.filename,
                    size: receipt.size,
                    type: receipt.contentType,
                    url: receipt.downloadUrl,
                    playbackUrl: receipt.playbackUrl,
                    status: receipt.status,
                  }}
                />
              </Section.Left>
            )}
            {proofs.length > 0 && (
              <Section.Left title={t("paymentProofTitle")} subtitle={t("paymentProofSubtitle")}>
                <EvidenceGrid
                  fullBleed
                  items={proofs.map((file) => ({
                    key: file.id,
                    name: file.filename,
                    size: file.size,
                    type: file.contentType,
                    url: file.downloadUrl,
                  }))}
                />
              </Section.Left>
            )}
          </div>
          <Section.Wrapper>{sections}</Section.Wrapper>
        </div>
      ) : (
        <Section.Wrapper>{sections}</Section.Wrapper>
      )}

      <ConfirmDialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        title={t(confirming === "void" ? "voidTitle" : "cancelTitle")}
        description={t(confirming === "void" ? "voidBody" : "cancelBody")}
        confirmLabel={t(confirming === "void" ? "voidExpense" : "cancelExpense")}
        onConfirm={() => act(confirming === "void" ? "void" : "cancel")}
      />
    </PageContainer>
  );
}
