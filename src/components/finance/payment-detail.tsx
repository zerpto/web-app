"use client";

import { XMarkIcon } from "@heroicons/react/20/solid";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { QueryError } from "@/components/ui/page";
import {
  cancelApPayment,
  postApPayment,
  removeApPaymentAllocation,
  voidApPayment,
} from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { ApplyPaymentDialog } from "./apply-payment-dialog";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { DOCS, type DocKind, dec } from "@/lib/finance";
import { cashAccountLabel, useCashAccounts } from "@/lib/cash";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useDocActions } from "@/lib/use-doc-actions";
import { useInvoice, useParty } from "./lookups";
import { PaymentStatusBadge } from "./status-badges";
import { DetailMeta, DetailSection } from "@/components/ui/detail";

/** One payment with the documents it was applied to. */
export function PaymentDetail({ kind, id }: { kind: DocKind; id: string }) {
  const t = useTranslations("payments");
  const tc = useTranslations("common");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const { byId: cashAccounts } = useCashAccounts();
  const ar = useApiQuery(
    "/v1/ar/payments/{id}",
    { id },
    (request) => sdk.customerPayments.getArPayment(request),
    { enabled: kind === "ar" },
  );
  const ap = useApiQuery(
    "/v1/ap/payments/{id}",
    { id },
    (request) => sdk.apPayments.getApPayment(request),
    { enabled: kind === "ap" },
  );
  const query = kind === "ar" ? ar : ap;
  const payment = query.data;
  const [applying, setApplying] = useState(false);
  const [confirming, setConfirming] = useState<"cancel" | "void" | null>(null);
  const queryClient = useQueryClient();
  const actions = useDocActions();
  const party = useParty(
    kind,
    payment ? ("customerId" in payment ? payment.customerId : payment.vendorId) : undefined,
  );

  if (query.isPending)
    return (
      <div
        aria-busy="true"
        className="h-80 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  if (query.isError) {
    return (
      <div className="space-y-3">
        <DetailSection>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </DetailSection>
      </div>
    );
  }
  const data = query.data!;
  const applied = data.allocations.reduce((sum, a) => sum.plus(dec(a.amount)), dec(0));
  const unapplied =
    "unallocatedAmount" in data && data.unallocatedAmount !== undefined
      ? dec(data.unallocatedAmount)
      : dec(data.amount).minus(applied);
  const purchaseOrderId = "purchaseOrderId" in data ? data.purchaseOrderId : null;
  const vendorId = "vendorId" in data ? data.vendorId : null;
  const bank = cashAccounts.get(
    ("paidVia" in data ? data.paidVia.cashAccountId : data.cashAccountId) ?? "",
  );
  // Only vendor payments have a lifecycle so far; customer payments are posted on creation.
  const status = "status" in data ? data.status : undefined;

  async function act(name: "post" | "cancel" | "void") {
    const call = { post: postApPayment, cancel: cancelApPayment, void: voidApPayment }[name];
    const result = await actions.run(name, (key) => call(id, key));
    if (!result.ok) return false;
    await invalidateResource(
      queryClient,
      "/v1/ap/payments",
      "/v1/ap/invoices",
      "/v1/gl/journal-entries",
      "/v1/reports",
    );
    toast.success(t(`actionDone.${name}`));
    return true;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">
            {t("detailTitle", { amount: formatMoney(data.amount, data.currency) })}
          </h1>
          <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
            {party.data?.name ?? "…"} · {formatDay(data.paymentDate)}
          </p>
        </div>
        {status && (
          <div className="flex flex-wrap items-center gap-3">
            <PaymentStatusBadge status={status} />
            {status === "draft" && (
              <>
                <Link
                  href={`${DOCS[kind].paymentsHref}/${encodeURIComponent(id)}/edit`}
                  className={buttonStyles("secondary")}
                >
                  {tc("edit")}
                </Link>
                <Button variant="secondary" onClick={() => setConfirming("cancel")}>
                  {t("cancelPayment")}
                </Button>
                <Button loading={actions.busy === "post"} onClick={() => act("post")}>
                  {t("confirmPayment")}
                </Button>
              </>
            )}
            {status === "posted" && (
              <Button variant="secondary" onClick={() => setConfirming("void")}>
                {t("voidPayment")}
              </Button>
            )}
          </div>
        )}
      </div>

      <DetailSection>
        <dl className="grid gap-x-6 gap-y-3 py-3 pr-(--gutter) pl-(--row-start) sm:grid-cols-2 lg:grid-cols-4">
          <DetailMeta label={t("method")}>
            {data.method ? <Badge>{t(`methods.${data.method}`)}</Badge> : "—"}
          </DetailMeta>
          <DetailMeta label={t("reference")}>{data.reference ?? "—"}</DetailMeta>
          <DetailMeta label={t(`depositAccount.${kind}`)}>
            {bank ? cashAccountLabel(bank) : "—"}
          </DetailMeta>
          {purchaseOrderId && (
            <DetailMeta label={t("downPaymentFor")}>
              <Link
                href={`/purchases/orders/${encodeURIComponent(purchaseOrderId)}`}
                className="text-brand-700 dark:text-brand-400 hover:underline"
              >
                {t("purchaseOrder")}
              </Link>
            </DetailMeta>
          )}
          <DetailMeta label={t("journalEntry")}>
            {data.journalEntryId ? (
              <Link
                href={`/accounting/journal/${encodeURIComponent(data.journalEntryId)}`}
                className="text-brand-700 dark:text-brand-400 hover:underline"
              >
                {t("viewJournal")}
              </Link>
            ) : (
              "—"
            )}
          </DetailMeta>
        </dl>

        <div className="border-t border-zinc-200 dark:border-white/10">
          <h2 className="pt-3 pr-(--gutter) pl-(--row-start) text-sm font-semibold text-zinc-900 dark:text-white">
            {t("appliedTo")}
          </h2>
          {data.allocations.length === 0 ? (
            <p className="py-2 pr-(--gutter) pl-(--row-start) text-sm text-zinc-500 dark:text-zinc-400">
              {t("nothingApplied")}
            </p>
          ) : (
            <ul className="mt-2 divide-y divide-zinc-200 dark:divide-white/10">
              {data.allocations.map((allocation) => (
                <AllocationRow
                  key={allocation.invoiceId}
                  kind={kind}
                  paymentId={id}
                  allocation={allocation}
                  currency={data.currency}
                />
              ))}
            </ul>
          )}
          {unapplied.gt(0) && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 py-2.5 pr-(--gutter) pl-(--row-start) text-sm text-zinc-600 dark:border-white/10 dark:text-zinc-400">
              <p>
                {t("unapplied", { amount: formatMoney(unapplied, data.currency) })} ·{" "}
                {t("unappliedNote")}
              </p>
              {kind === "ap" && vendorId && (
                <Button size="sm" variant="secondary" onClick={() => setApplying(true)}>
                  {t("applyToBills")}
                </Button>
              )}
            </div>
          )}
        </div>
      </DetailSection>
      <ConfirmDialog
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        title={t(confirming === "void" ? "voidTitle" : "cancelTitle")}
        description={t(confirming === "void" ? "voidBody" : "cancelBody")}
        confirmLabel={t(confirming === "void" ? "voidPayment" : "cancelPayment")}
        onConfirm={() => act(confirming === "void" ? "void" : "cancel")}
      />
      {applying && vendorId && (
        <ApplyPaymentDialog
          paymentId={id}
          vendorId={vendorId}
          currency={data.currency}
          unallocated={unapplied.toFixed(2)}
          onClose={() => setApplying(false)}
        />
      )}
    </div>
  );
}

function AllocationRow({
  kind,
  paymentId,
  allocation,
  currency,
}: {
  kind: DocKind;
  paymentId: string;
  allocation: { invoiceId: string; amount: string };
  currency: string;
}) {
  const t = useTranslations("payments");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const [removing, setRemoving] = useState(false);
  const formatMoney = useFormatMoney();
  const invoice = useInvoice(kind, allocation.invoiceId);
  return (
    <li className="flex items-center justify-between gap-4 py-2.5 pr-(--gutter) pl-(--row-start) text-sm">
      <Link
        href={`${DOCS[kind].invoicesHref}/${encodeURIComponent(allocation.invoiceId)}`}
        className="hover:text-brand-700 dark:hover:text-brand-400 font-medium text-zinc-900 hover:underline dark:text-white"
      >
        {invoice.data?.number ?? allocation.invoiceId}
      </Link>
      <span className="flex items-center gap-2">
        <span className="font-medium text-zinc-900 tabular-nums dark:text-white">
          {formatMoney(allocation.amount, currency)}
        </span>
        {kind === "ap" && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setRemoving(true)}
            aria-label={`${t("removeAllocation")} ${invoice.data?.number ?? ""}`}
          >
            <XMarkIcon aria-hidden="true" className="size-4" />
            {t("removeAllocation")}
          </Button>
        )}
      </span>
      <ConfirmDialog
        open={removing}
        onClose={() => setRemoving(false)}
        title={t("removeAllocationTitle")}
        description={t("removeAllocationBody", {
          amount: formatMoney(allocation.amount, currency),
          number: invoice.data?.number ?? "",
        })}
        confirmLabel={t("removeAllocationSubmit")}
        onConfirm={async () => {
          const result = await removeApPaymentAllocation(paymentId, allocation.invoiceId);
          if (!result.ok) {
            toast.error(errorMessage(result));
            return false;
          }
          await invalidateResource(
            queryClient,
            "/v1/ap/payments",
            "/v1/ap/invoices",
            "/v1/gl/journal-entries",
            "/v1/reports",
          );
          toast.success(t("allocationRemoved"));
          return true;
        }}
      />
    </li>
  );
}
