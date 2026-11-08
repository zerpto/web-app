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
import { cancelIncome, postIncome, voidIncome } from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useCrumbs } from "@/lib/breadcrumbs";
import { accountLabel, taxLabel, useAccounts, useTaxRates, useTenantTimezone } from "@/lib/finance";
import { cashAccountLabel, useCashAccounts } from "@/lib/cash";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useDocActions } from "@/lib/use-doc-actions";
import { PartyName, useParty } from "./lookups";
import { useIncome } from "./income-lookups";
import { IncomeStatusBadge } from "./status-badges";
import { EvidenceGrid, NotePane } from "@/components/orders/receipt-parts";
import { DetailMeta, detailStyles, Section } from "@/components/ui/detail";

/** One income entry: payer, lines, totals, attachments, and the draft → posted / cancelled / void actions. */
export function IncomeDetail({ id }: { id: string }) {
  const t = useTranslations("income");
  const tc = useTranslations("common");
  const c = useCrumbs();
  const format = useFormatter();
  const { timeZone } = useTenantTimezone();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const queryClient = useQueryClient();
  const actions = useDocActions();
  const income = useIncome(id);
  const { byId: accounts } = useAccounts();
  const { byId: cashAccounts } = useCashAccounts();
  const { byId: taxRates } = useTaxRates();
  const party = useParty("ar", income.data?.customerId ?? undefined);
  const [confirming, setConfirming] = useState<"cancel" | "void" | null>(null);

  if (income.isPending) {
    return (
      <div
        aria-busy="true"
        className="h-[32rem] animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (income.isError) {
    return (
      <PageContainer>
        <Section>
          <QueryError error={income.error} onRetry={() => income.refetch()} />
        </Section>
      </PageContainer>
    );
  }
  const inc = income.data!;
  const cash = cashAccounts.get(inc.cashAccountId);

  async function act(name: "post" | "cancel" | "void") {
    const call = { post: postIncome, cancel: cancelIncome, void: voidIncome }[name];
    const result = await actions.run(name, (key) => call(id, key));
    if (!result.ok) return false;
    await invalidateResource(queryClient, "/v1/income", "/v1/gl/journal-entries", "/v1/reports");
    toast.success(t(`actionDone.${name}`));
    return true;
  }

  // The receipt and payment proof each get their own pane beside the sections; without either the
  // sections run the full width of the page, under the left menu, like any other detail page.
  const receipt = inc.attachments.find((file) => file.kind === "receipt") ?? null;
  const proofs = inc.attachments.filter((file) => file.kind === "payment_proof");
  const fullBleed = receipt === null && proofs.length === 0;

  const sections = (
    <>
      <Section.Right
        title={inc.customerId ? (party.data?.name ?? "…") : (inc.payerName ?? t("noPayer"))}
        fullBleed={fullBleed}
      >
        <Section.Right.Content className="pt-0" fullBleed={fullBleed}>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm lg:grid-cols-4">
            <DetailMeta label={t("incomeDate")}>
              {format.dateTime(inc.incomedAt, {
                dateStyle: "medium",
                timeStyle: "medium",
                timeZone,
              })}
            </DetailMeta>
            <DetailMeta label={t("currency")}>{inc.currency}</DetailMeta>
            <DetailMeta label={t("methodLabel")}>
              {inc.method ? <Badge>{t(`methods.${inc.method}`)}</Badge> : "—"}
            </DetailMeta>
            <DetailMeta label={t("paidInto")}>{cash ? cashAccountLabel(cash) : "—"}</DetailMeta>
            {inc.reference && <DetailMeta label={t("referenceLabel")}>{inc.reference}</DetailMeta>}
            {inc.customerId && (
              <DetailMeta label={t("customer")}>
                <TextLink href={`/sales/customers/${encodeURIComponent(inc.customerId)}`}>
                  <PartyName kind="ar" id={inc.customerId} />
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
              {inc.lines.map((line) => {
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
                      {formatMoney(line.unitPrice, inc.currency)}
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
                      {formatMoney(line.lineTotal, inc.currency)}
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
            {inc.notes && (
              <>
                <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                  {t("notes")}
                </p>
                <p className="mt-1 whitespace-pre-line text-zinc-700 dark:text-zinc-300">
                  {inc.notes}
                </p>
              </>
            )}
          </div>
          <dl className="w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <dt>{t("subtotal")}</dt>
              <dd className="tabular-nums">{formatMoney(inc.subtotal, inc.currency)}</dd>
            </div>
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <dt>{t("taxTotal")}</dt>
              <dd className="tabular-nums">{formatMoney(inc.taxTotal, inc.currency)}</dd>
            </div>
            <div className="flex justify-between border-t border-zinc-200 pt-3 text-base font-semibold text-zinc-900 dark:border-white/10 dark:text-white">
              <dt>{t("total")}</dt>
              <dd className="tabular-nums">{formatMoney(inc.total, inc.currency)}</dd>
            </div>
          </dl>
        </Section.Right.Content>
      </Section.Right>

      {inc.journalEntryId && (
        <Section.Right fullBleed={fullBleed}>
          <Section.Right.Content fullBleed={fullBleed}>
            <TextLink
              href={`/accounting/journal/${encodeURIComponent(inc.journalEntryId)}`}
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
        title={inc.number}
        description={`${inc.customerId ? (party.data?.name ?? "…") : (inc.payerName ?? "…")} · ${formatDay(inc.incomeDate)}`}
        crumbs={[...c.nav("/sales/income"), { label: inc.number }]}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <IncomeStatusBadge status={inc.status} />
            <Can>
              {inc.status === "draft" && (
                <>
                  <TextLink
                    href={`/sales/income/${encodeURIComponent(id)}/edit`}
                    variant="secondary"
                  >
                    {tc("edit")}
                  </TextLink>
                  <Button variant="danger" onClick={() => setConfirming("cancel")}>
                    {t("cancelIncome")}
                  </Button>
                  <Button loading={actions.busy === "post"} onClick={() => act("post")}>
                    {t("confirmIncome")}
                  </Button>
                </>
              )}
              {inc.status === "posted" && (
                <Button variant="danger" onClick={() => setConfirming("void")}>
                  {t("voidIncome")}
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
        confirmLabel={t(confirming === "void" ? "voidIncome" : "cancelIncome")}
        onConfirm={() => act(confirming === "void" ? "void" : "cancel")}
      />
    </PageContainer>
  );
}
