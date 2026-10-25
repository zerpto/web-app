"use client";

import {
  BanknotesIcon,
  CheckCircleIcon,
  NoSymbolIcon,
  PencilSquareIcon,
  ReceiptPercentIcon,
} from "@heroicons/react/20/solid";
import { useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import clsx from "clsx";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PageContainer, PageHeader, QueryError } from "@/components/ui/page";
import { postApInvoice, postArInvoice, voidApInvoice, voidArInvoice } from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import {
  accountLabel,
  type AnyPayment,
  DOCS,
  type DocKind,
  dec,
  isOverdue,
  taxLabel,
  useAccounts,
  useTaxRates,
} from "@/lib/finance";
import { today, useFormatDay, useFormatMoney } from "@/lib/format";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { useInvoiceDocument } from "./invoice-file";
import { VendorInfo } from "./vendor-info";
import { NotePane, ReceiptSplit } from "@/components/orders/receipt-parts";
import { useInvoice, useParty } from "./lookups";
import { WithholdingDialog } from "@/components/tax/withholding-dialog";
import { DocStatusBadge } from "./status-badges";
import { DetailMeta, detailStyles, Section } from "@/components/ui/detail";

/** One AR invoice / AP bill: lines, totals, payments, and the draft → posted → paid actions. */
export function InvoiceDetail({
  kind,
  id,
  paymentHref,
}: {
  kind: DocKind;
  id: string;
  /** Where "Record payment" leads; default: the new-payment page under the global list. */
  paymentHref?: string;
}) {
  const t = useTranslations("documents");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const doc = DOCS[kind];
  const invoice = useInvoice(kind, id);
  const data = invoice.data;
  const party = useParty(
    kind,
    data ? ("customerId" in data ? data.customerId : data.vendorId) : undefined,
  );
  const { byId: accounts } = useAccounts();
  const { byId: taxRates } = useTaxRates();
  const [posting, setPosting] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const [withholding, setWithholding] = useState(false);
  const [postKey, setPostKey] = useState(newIdempotencyKey);
  const [voidKey, setVoidKey] = useState(newIdempotencyKey);

  if (invoice.isPending) {
    return (
      <div
        aria-busy="true"
        className="h-[32rem] animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (invoice.isError) {
    return (
      <PageContainer>
        <Section>
          <QueryError error={invoice.error} onRetry={() => invoice.refetch()} />
        </Section>
      </PageContainer>
    );
  }
  const inv = invoice.data!;
  const partyId = "customerId" in inv ? inv.customerId : inv.vendorId;
  const total = dec(inv.total);
  const due = dec(inv.amountDue);
  const paid = total.minus(due);
  const open = inv.status === "posted" || inv.status === "partially_paid";
  const overdue = isOverdue(inv, today());
  const daysLate = overdue
    ? Math.max(1, Math.round((Date.parse(today()) - inv.dueDate.getTime()) / 86_400_000))
    : 0;
  const paidPercent = total.gt(0) ? Math.min(100, paid.div(total).times(100).toNumber()) : 0;

  async function refresh() {
    await invalidateResource(
      queryClient,
      doc.invoicesPath,
      doc.paymentsPath,
      "/v1/gl/journal-entries",
      "/v1/reports",
    );
  }

  const documentId = "documentId" in inv ? inv.documentId : null;
  const sections = (
    <>
      {open && (
        <Section>
          <Section.Content>
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <span className="font-medium text-zinc-900 dark:text-white">
                {t("paidProgress", {
                  paid: formatMoney(paid, inv.currency),
                  total: formatMoney(total, inv.currency),
                })}
              </span>
              <span className="text-zinc-500 dark:text-zinc-400">
                {t("amountDue")}:{" "}
                <span className="font-semibold text-zinc-900 dark:text-white">
                  {formatMoney(due, inv.currency)}
                </span>
              </span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10">
              <div
                className="bg-accent-500 h-full rounded-full"
                style={{ width: `${paidPercent}%` }}
              />
            </div>
          </Section.Content>
        </Section>
      )}

      {/* The party, as a receipt shows its vendor (`VendorInfo` fits a customer too). */}
      <Section title={party.data?.name ?? "…"}>
        <Section.Content className="pt-0">
          {party.data ? (
            <VendorInfo vendor={party.data} />
          ) : (
            <div className="h-10 animate-pulse rounded bg-zinc-100 dark:bg-white/5" />
          )}
        </Section.Content>
      </Section>

      <Section title={t("detailsTitle")}>
        <Section.Content className="pt-0">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm lg:grid-cols-4">
            <DetailMeta label={t("invoiceDate")}>{formatDay(inv.invoiceDate)}</DetailMeta>
            <DetailMeta label={t("dueDate")}>{formatDay(inv.dueDate)}</DetailMeta>
            {"vendorInvoiceNumber" in inv && inv.vendorInvoiceNumber && (
              <DetailMeta label={t("vendorInvoiceNumber")}>{inv.vendorInvoiceNumber}</DetailMeta>
            )}
            <DetailMeta label={t("currency")}>{inv.currency}</DetailMeta>
            {"matchStatus" in inv && inv.matchStatus && inv.matchStatus !== "not_applicable" && (
              <DetailMeta label={t("match.label")}>
                <Badge tone={inv.matchStatus === "exceeds_tolerance" ? "warning" : "success"}>
                  {t(`match.${inv.matchStatus}`)}
                </Badge>
              </DetailMeta>
            )}
            {"receiptIds" in inv && inv.receiptIds && inv.receiptIds.length > 0 && (
              <DetailMeta label={t("fromReceipts", { count: inv.receiptIds.length })}>
                <Link
                  href={`/purchases/receipts`}
                  className="text-brand-700 dark:text-brand-400 hover:underline"
                >
                  {t("viewReceipts")}
                </Link>
              </DetailMeta>
            )}
            {"applyDownPayments" in inv && inv.applyDownPayments && (
              <DetailMeta label={t("downPaymentsApplied")}>{t("yes")}</DetailMeta>
            )}
          </dl>
        </Section.Content>
      </Section>

      <Section title={t("lines")}>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200 text-[13px] dark:divide-white/10">
            <thead className="bg-zinc-50 text-left text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
              <tr>
                <th scope="col" className={detailStyles.th}>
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
              {inv.lines.map((line) => {
                const rate = line.taxRateId ? taxRates.get(line.taxRateId) : undefined;
                const account = accounts.get(line.accountId);
                return (
                  <tr key={line.id}>
                    <td className={detailStyles.td}>
                      <p className="text-zinc-900 dark:text-white">{line.description}</p>
                      {account && (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          {accountLabel(account)}
                        </p>
                      )}
                      {kind === "ap" &&
                        inv.status !== "draft" &&
                        inv.status !== "void" &&
                        account?.type === "asset" && (
                          <Link
                            href={`/accounting/assets/new?bill=${encodeURIComponent(id)}&line=${encodeURIComponent(line.id)}`}
                            className="text-brand-700 dark:text-brand-400 mt-0.5 inline-block text-xs font-medium hover:underline"
                          >
                            {t("registerAsset")}
                          </Link>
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
                      {formatMoney(line.unitPrice, inv.currency)}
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
                      {formatMoney(line.lineSubtotal, inv.currency)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <Section.Content className="flex flex-col gap-4 border-t border-zinc-200 bg-zinc-50/60 sm:flex-row sm:justify-between dark:border-white/10 dark:bg-white/[0.02]">
          <div className="max-w-sm text-sm">
            {inv.notes && (
              <>
                <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                  {t("notes")}
                </p>
                <p className="mt-1 whitespace-pre-line text-zinc-700 dark:text-zinc-300">
                  {inv.notes}
                </p>
              </>
            )}
          </div>
          <dl className="w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <dt>{t("subtotal")}</dt>
              <dd className="tabular-nums">{formatMoney(inv.subtotal, inv.currency)}</dd>
            </div>
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <dt>{t("taxTotal")}</dt>
              <dd className="tabular-nums">{formatMoney(inv.taxTotal, inv.currency)}</dd>
            </div>
            <div className="flex justify-between border-t border-zinc-200 pt-3 text-base font-semibold text-zinc-900 dark:border-white/10 dark:text-white">
              <dt>{t("total")}</dt>
              <dd className="tabular-nums">{formatMoney(inv.total, inv.currency)}</dd>
            </div>
            {inv.status !== "draft" && inv.status !== "void" && (
              <div className="flex justify-between font-medium text-zinc-900 dark:text-white">
                <dt>{t("amountDue")}</dt>
                <dd className="tabular-nums">{formatMoney(inv.amountDue, inv.currency)}</dd>
              </div>
            )}
          </dl>
        </Section.Content>
      </Section>

      {inv.status !== "draft" &&
        (inv.journalEntryId ||
          (kind === "ar" && inv.status !== "void" && dec(inv.taxTotal).gt(0))) && (
          <Section>
            <Section.Content className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {inv.journalEntryId && (
                <Link
                  href={`/accounting/journal/${encodeURIComponent(inv.journalEntryId)}`}
                  className="text-brand-700 dark:text-brand-400 font-medium hover:underline"
                >
                  {t("viewJournal")}
                </Link>
              )}
              {kind === "ar" && inv.status !== "void" && dec(inv.taxTotal).gt(0) && (
                <Link
                  href="/accounting/tax-invoices"
                  className="text-brand-700 dark:text-brand-400 font-medium hover:underline"
                >
                  {t("viewTaxInvoice")}
                </Link>
              )}
            </Section.Content>
          </Section>
        )}

      {inv.status !== "draft" && <AppliedPayments kind={kind} invoiceId={id} partyId={partyId} />}
    </>
  );

  return (
    <PageContainer>
      <PageHeader
        title={inv.number}
        description={`${party.data?.name ?? "…"} · ${t("dueOn", { date: formatDay(inv.dueDate) })}`}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <DocStatusBadge status={inv.status} />
            {overdue && <Badge tone="warning">{t("overdueBy", { days: daysLate })}</Badge>}
            {inv.status === "draft" && (
              <>
                <Link
                  href={`${doc.invoicesHref}/${encodeURIComponent(id)}/edit`}
                  className={buttonStyles("secondary")}
                >
                  <PencilSquareIcon aria-hidden="true" className="size-5" />
                  {t("edit")}
                </Link>
                <Button onClick={() => setPosting(true)}>
                  <CheckCircleIcon aria-hidden="true" className="size-5" />
                  {t("post")}
                </Button>
              </>
            )}
            {kind === "ap" &&
              (inv.status === "posted" ||
                inv.status === "partially_paid" ||
                inv.status === "paid") && (
                <Button variant="secondary" onClick={() => setWithholding(true)}>
                  <ReceiptPercentIcon aria-hidden="true" className="size-5" />
                  {t("withholdPph")}
                </Button>
              )}
            {open && (
              <>
                {inv.status === "posted" && (
                  <Button variant="secondary" onClick={() => setVoiding(true)}>
                    <NoSymbolIcon aria-hidden="true" className="size-5" />
                    {t("void")}
                  </Button>
                )}
                <Link
                  href={paymentHref ?? `${doc.paymentsHref}/new?invoice=${encodeURIComponent(id)}`}
                  className={buttonStyles("primary")}
                >
                  <BanknotesIcon aria-hidden="true" className="size-5" />
                  {t("recordPayment")}
                </Link>
              </>
            )}
          </div>
        }
      />

      {/* Status notes sit above the layout, full width. */}
      <div className="mb-3 space-y-3 empty:hidden">
        {inv.status === "draft" && (
          <div
            role="status"
            className="bleed flex gap-3 border-y border-amber-300 bg-amber-50 py-2.5 pr-(--gutter) pl-(--row-start) text-sm dark:border-amber-500/30 dark:bg-amber-500/10"
          >
            <PencilSquareIcon
              aria-hidden="true"
              className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400"
            />
            <div>
              <p className="font-semibold text-amber-900 dark:text-amber-200">
                {t("draftBannerTitle")}
              </p>
              <p className="mt-0.5 text-amber-800 dark:text-amber-300/80">
                {t(`draftBannerBody.${kind}`)}
              </p>
            </div>
          </div>
        )}
        {inv.status === "void" && <Alert tone="info">{t("voidedNote")}</Alert>}
        {inv.status === "paid" && (
          <Alert tone="info">
            <span className="font-medium">{t("paidInFull")}</span>
          </Alert>
        )}
      </div>

      {/* The vendor's invoice beside the bill, as the delivery note is beside a receipt; without a
          file the sections run the full width. */}
      {documentId ? (
        <ReceiptSplit pane={<InvoiceFilePane id={documentId} />}>{sections}</ReceiptSplit>
      ) : (
        <Section.Wrapper>{sections}</Section.Wrapper>
      )}

      {withholding && <WithholdingDialog invoiceId={id} onClose={() => setWithholding(false)} />}

      <ConfirmDialog
        open={posting}
        onClose={() => setPosting(false)}
        title={t("postTitle", { number: inv.number })}
        description={t("postBody")}
        confirmLabel={t("postSubmit")}
        onConfirm={async () => {
          const result = await (kind === "ar" ? postArInvoice : postApInvoice)(id, postKey);
          if (!result.ok) {
            if (shouldRotateIdempotencyKey(result)) setPostKey(newIdempotencyKey());
            toast.error(errorMessage(result));
            return false;
          }
          await refresh();
          toast.success(t("postedToast", { number: inv.number }));
          return true;
        }}
      />
      <ConfirmDialog
        open={voiding}
        onClose={() => setVoiding(false)}
        title={t("voidTitle", { number: inv.number })}
        description={t("voidBody")}
        confirmLabel={t("voidSubmit")}
        onConfirm={async () => {
          const result = await (kind === "ar" ? voidArInvoice : voidApInvoice)(id, voidKey);
          if (!result.ok) {
            if (shouldRotateIdempotencyKey(result)) setVoidKey(newIdempotencyKey());
            toast.error(errorMessage(result));
            return false;
          }
          await refresh();
          toast.success(t("voidedToast", { number: inv.number }));
          return true;
        }}
      />
    </PageContainer>
  );
}

/** The vendor's invoice file in the left pane, read-only: images and PDFs shown in place. */
function InvoiceFilePane({ id }: { id: string }) {
  const t = useTranslations("documents.file");
  const file = useInvoiceDocument(id);
  const doc = file.data;
  return (
    <NotePane
      title={t("label")}
      subtitle={t("subtitle")}
      file={
        doc
          ? { name: doc.filename, size: doc.size, type: doc.contentType, url: doc.downloadUrl }
          : null
      }
    />
  );
}

/** Payments of this party whose allocations include the invoice (the API filters by party only). */
function AppliedPayments({
  kind,
  invoiceId,
  partyId,
}: {
  kind: DocKind;
  invoiceId: string;
  partyId: string;
}) {
  const t = useTranslations("documents");
  const tp = useTranslations("payments");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const doc = DOCS[kind];
  const list = useCursorList(doc.paymentsPath, {
    limit: 100,
    filters: { [kind === "ar" ? "customerId" : "vendorId"]: partyId } as never,
  });
  const rows = (list.rows as AnyPayment[]).flatMap((payment) => {
    const allocation = payment.allocations.find((a) => a.invoiceId === invoiceId);
    return allocation ? [{ payment, allocation }] : [];
  });

  return (
    <Section title={t("paymentsApplied")}>
      <div className="divide-y divide-zinc-200 dark:divide-white/10">
        {list.isPending ? (
          <div className="h-16 animate-pulse" aria-busy="true" />
        ) : rows.length === 0 ? (
          <p className={clsx(detailStyles.row, "text-sm text-zinc-500 dark:text-zinc-400")}>
            {t("noPayments")}
          </p>
        ) : (
          rows.map(({ payment, allocation }) => (
            <div
              key={payment.id}
              className={clsx(
                detailStyles.row,
                "flex flex-wrap items-center gap-x-6 gap-y-1 text-sm",
              )}
            >
              <span className="min-w-32 text-zinc-900 dark:text-white">
                {format.dateTime(new Date(payment.paymentDate), { dateStyle: "medium" })}
              </span>
              <span className="flex-1 text-zinc-600 dark:text-zinc-300">
                {payment.method ? tp(`methods.${payment.method}`) : ""}
                {payment.reference ? ` · ${payment.reference}` : ""}
              </span>
              <span className="font-medium text-zinc-900 tabular-nums dark:text-white">
                {formatMoney(allocation.amount, payment.currency)}
              </span>
              <Link
                href={`${doc.paymentsHref}/${encodeURIComponent(payment.id)}`}
                className="text-brand-700 dark:text-brand-400 font-medium hover:underline"
              >
                {t("viewPayment")}
              </Link>
            </div>
          ))
        )}
      </div>
    </Section>
  );
}
