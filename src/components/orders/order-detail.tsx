"use client";

import {
  ArrowRightIcon,
  CheckCircleIcon,
  DocumentPlusIcon,
  InboxArrowDownIcon,
  LockClosedIcon,
  NoSymbolIcon,
  PaperAirplaneIcon,
  PencilSquareIcon,
  TruckIcon,
} from "@heroicons/react/20/solid";
import { useQueryClient } from "@tanstack/react-query";
import Decimal from "decimal.js";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ApprovalBanner } from "@/components/approvals/approval-banner";
import { useParty } from "@/components/finance/lookups";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { Button, buttonStyles } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { PageContainer, PageHeader, QueryError } from "@/components/ui/page";
import { invalidateOperations } from "@/lib/api/invalidate";
import {
  cancelPurchaseOrder,
  cancelSalesOrder,
  closePurchaseOrder,
  confirmSalesOrder,
  convertQuotation,
  submitPurchaseOrder,
  updateQuotation,
} from "@/lib/api/operations-api";
import type { ActionResult } from "@/lib/api/result";
import { accountLabel, taxLabel, useAccounts, useTaxRates } from "@/lib/finance";
import { today, useFormatDay, useFormatMoney, dayKey } from "@/lib/format";
import {
  ORDERS,
  type OrderKind,
  orderDate,
  orderPartyId,
  orderSecondDate,
  useOrder,
} from "@/lib/orders";
import { useDocActions } from "@/lib/use-doc-actions";
import { CreateFromOrderDialog } from "./create-from-order-dialog";
import { FulfilmentSection } from "./fulfilment";
import { OrderStatusBadge } from "./status-badges";
import { DetailMeta, Section } from "@/components/ui/detail";

type Confirming = "cancel" | "close" | "convert" | null;

/** Quantities handled so far, per line (purchase orders receive and bill, sales orders deliver and invoice). */
type LineProgress = {
  receivedQuantity?: string;
  billedQuantity?: string;
  deliveredQuantity?: string;
  invoicedQuantity?: string;
};

/** One quotation / sales order / purchase order with the actions its status allows. */
export function OrderDetail({
  kind,
  id,
  backHref,
  backLabel,
  editHref,
}: {
  kind: OrderKind;
  id: string;
  /** Where the back link goes, and what it says, when the page is opened from somewhere other than the order list. */
  backHref?: string;
  backLabel?: string;
  /** Where the Edit button goes (default: the order's own edit page). */
  editHref?: string;
}) {
  const t = useTranslations("orders");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const queryClient = useQueryClient();
  const router = useRouter();
  const config = ORDERS[kind];
  const query = useOrder(kind, id);
  const order = query.data;
  const party = useParty(config.party, order ? orderPartyId(order) : undefined);
  const { byId: accounts } = useAccounts();
  const { byId: taxRates } = useTaxRates();
  const { run, busy } = useDocActions();
  const [confirming, setConfirming] = useState<Confirming>(null);
  const [creating, setCreating] = useState(false);

  if (query.isPending) {
    return (
      <div
        aria-busy="true"
        className="h-[32rem] animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (query.isError) {
    return (
      <div className="space-y-3">
        <BackLink href={backHref ?? config.href}>{backLabel ?? t(`backTo.${kind}`)}</BackLink>
        <Section>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </Section>
      </div>
    );
  }

  const o = query.data!;
  const lines = o.lines as ((typeof o.lines)[number] & LineProgress)[];
  const progress =
    kind === "purchase_order" ? "received" : kind === "sales_order" ? "delivered" : null;
  const secondary =
    kind === "purchase_order" ? "billed" : kind === "sales_order" ? "invoiced" : null;
  const sum = (key: keyof LineProgress) =>
    lines.reduce((total, line) => total.plus(line[key] ?? 0), new Decimal(0));
  const ordered = lines.reduce((total, line) => total.plus(line.quantity), new Decimal(0));
  const done = progress ? sum(`${progress}Quantity`) : new Decimal(0);
  const doneSecondary = secondary ? sum(`${secondary}Quantity`) : new Decimal(0);
  const donePercent = ordered.gt(0) ? Decimal.min(100, done.div(ordered).times(100)).toNumber() : 0;
  const canBill = progress ? done.minus(doneSecondary).gt(0) : false;
  const expired =
    kind === "quotation" &&
    "validUntil" in o &&
    o.validUntil &&
    dayKey(o.validUntil) < today() &&
    o.status !== "converted";

  async function refresh() {
    await invalidateOperations(queryClient);
  }

  async function simple<T>(
    name: string,
    call: (key: string) => Promise<ActionResult<T>>,
    toastKey:
      | "markedSent"
      | "markedAccepted"
      | "confirmedToast"
      | "submittedToast"
      | "cancelledToast"
      | "closedToast",
  ) {
    const result = await run(name, call);
    if (!result.ok) return false;
    await refresh();
    toast.success(t(toastKey, { number: o.number }));
    return true;
  }

  const status = o.status as string;
  // Nothing is received/delivered or billed before approval, so those columns would only show 0.
  const showProgress = status !== "draft" && status !== "pending_approval";
  const secondDate = orderSecondDate(o);

  return (
    <PageContainer>
      <PageHeader
        title={o.number}
        description={`${party.data?.name ?? "…"} · ${formatDay(orderDate(o))}`}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <OrderStatusBadge status={o.status} />

            {status === "draft" && (
              <Link
                href={editHref ?? `${config.href}/${encodeURIComponent(id)}/edit`}
                className={buttonStyles("secondary")}
              >
                <PencilSquareIcon aria-hidden="true" className="size-5" />
                {t("edit")}
              </Link>
            )}

            {kind === "quotation" && (
              <>
                {status === "draft" && (
                  <Button
                    variant="secondary"
                    loading={busy === "sent"}
                    onClick={() =>
                      simple("sent", () => updateQuotation(id, { status: "sent" }), "markedSent")
                    }
                  >
                    <PaperAirplaneIcon aria-hidden="true" className="size-5" />
                    {t("markSent")}
                  </Button>
                )}
                {status === "sent" && (
                  <Button
                    variant="secondary"
                    loading={busy === "accepted"}
                    onClick={() =>
                      simple(
                        "accepted",
                        () => updateQuotation(id, { status: "accepted" }),
                        "markedAccepted",
                      )
                    }
                  >
                    <CheckCircleIcon aria-hidden="true" className="size-5" />
                    {t("markAccepted")}
                  </Button>
                )}
                {(status === "draft" || status === "sent" || status === "accepted") && (
                  <Button onClick={() => setConfirming("convert")}>
                    <ArrowRightIcon aria-hidden="true" className="size-5" />
                    {t("convert")}
                  </Button>
                )}
              </>
            )}

            {kind === "sales_order" && (
              <>
                {status === "draft" && (
                  <Button
                    loading={busy === "confirm"}
                    onClick={() =>
                      simple("confirm", (key) => confirmSalesOrder(id, key), "confirmedToast")
                    }
                  >
                    <CheckCircleIcon aria-hidden="true" className="size-5" />
                    {t("confirm")}
                  </Button>
                )}
                {(status === "confirmed" || status === "partially_delivered") && (
                  <Link
                    href={`/sales/deliveries/new?order=${encodeURIComponent(id)}`}
                    className={buttonStyles(canBill ? "secondary" : "primary")}
                  >
                    <TruckIcon aria-hidden="true" className="size-5" />
                    {t("createDelivery")}
                  </Link>
                )}
                {canBill && (status === "partially_delivered" || status === "delivered") && (
                  <Button onClick={() => setCreating(true)}>
                    <DocumentPlusIcon aria-hidden="true" className="size-5" />
                    {t("createInvoice")}
                  </Button>
                )}
                {(status === "draft" || status === "confirmed") && (
                  <Button variant="secondary" onClick={() => setConfirming("cancel")}>
                    <NoSymbolIcon aria-hidden="true" className="size-5" />
                    {t("cancel")}
                  </Button>
                )}
              </>
            )}

            {kind === "purchase_order" && (
              <>
                {status === "draft" && (
                  <Button
                    loading={busy === "submit"}
                    onClick={() =>
                      simple("submit", (key) => submitPurchaseOrder(id, key), "submittedToast")
                    }
                  >
                    <PaperAirplaneIcon aria-hidden="true" className="size-5" />
                    {t("submit")}
                  </Button>
                )}
                {(status === "approved" || status === "partially_received") && (
                  <Link
                    href={`/purchases/receipts/new?order=${encodeURIComponent(id)}`}
                    className={buttonStyles(canBill ? "secondary" : "primary")}
                  >
                    <InboxArrowDownIcon aria-hidden="true" className="size-5" />
                    {t("receiveGoods")}
                  </Link>
                )}
                {canBill && (
                  <Button onClick={() => setCreating(true)}>
                    <DocumentPlusIcon aria-hidden="true" className="size-5" />
                    {t("createBill")}
                  </Button>
                )}
                {/* Closing is for orders that were approved but won't be completed. */}
                {(status === "approved" || status === "partially_received") && (
                  <Button variant="secondary" onClick={() => setConfirming("close")}>
                    <LockClosedIcon aria-hidden="true" className="size-5" />
                    {t("close")}
                  </Button>
                )}
                {/* Cancelling is only possible before any goods are received. */}
                {(status === "draft" || status === "pending_approval" || status === "approved") && (
                  <Button variant="secondary" onClick={() => setConfirming("cancel")}>
                    <NoSymbolIcon aria-hidden="true" className="size-5" />
                    {t("cancel")}
                  </Button>
                )}
              </>
            )}
          </div>
        }
      />

      <Section.Wrapper>
        {kind === "purchase_order" && (
          <ApprovalBanner documentType="purchase_order" documentId={id} status={status} />
        )}
        {status === "draft" && (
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
        {expired && status !== "expired" && <Alert tone="info">{t("expiredNote")}</Alert>}
        {kind === "quotation" && "salesOrderId" in o && o.salesOrderId && (
          <Alert tone="info">
            {t("convertedNote")}{" "}
            <Link
              href={`/sales/orders/${encodeURIComponent(o.salesOrderId)}`}
              className="font-medium underline"
            >
              {t("openSalesOrder")}
            </Link>
          </Alert>
        )}
        {kind === "sales_order" && "quotationId" in o && o.quotationId && (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {t("fromQuotation")}{" "}
            <Link
              href={`/sales/quotations/${encodeURIComponent(o.quotationId)}`}
              className="text-brand-700 dark:text-brand-400 font-medium hover:underline"
            >
              {t("openQuotation")}
            </Link>
          </p>
        )}

        {progress && showProgress && (
          <Section>
            <Section.Content>
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span className="font-medium text-zinc-900 dark:text-white">
                  {t(`progress.${progress}`, {
                    done: format.number(done.toNumber()),
                    total: format.number(ordered.toNumber()),
                  })}
                </span>
                {secondary && (
                  <span className="text-zinc-500 dark:text-zinc-400">
                    {t(`progress.${secondary}`, {
                      done: format.number(doneSecondary.toNumber()),
                      total: format.number(done.toNumber()),
                    })}
                  </span>
                )}
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10">
                <div
                  className="bg-accent-500 h-full rounded-full"
                  style={{ width: `${donePercent}%` }}
                />
              </div>
            </Section.Content>
          </Section>
        )}

        <Section>
          <Section.Content className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                {t(`partyHeading.${config.party}`)}
              </p>
              {party.data ? (
                <div className="mt-2 space-y-0.5 text-sm text-zinc-700 dark:text-zinc-300">
                  <Link
                    href={config.party === "ar" ? "/sales/customers" : "/purchases/vendors"}
                    className="hover:text-brand-700 dark:hover:text-brand-400 font-semibold text-zinc-900 hover:underline dark:text-white"
                  >
                    {party.data.name}
                  </Link>
                  {party.data.email && <p>{party.data.email}</p>}
                  {party.data.address?.line1 && <p>{party.data.address.line1}</p>}
                </div>
              ) : (
                <div className="mt-2 h-10 w-40 animate-pulse rounded bg-zinc-100 dark:bg-white/10" />
              )}
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <DetailMeta label={t(`date.${kind}`)}>{formatDay(orderDate(o))}</DetailMeta>
              <DetailMeta label={t(`secondDate.${kind}`)}>
                {secondDate ? formatDay(secondDate) : "—"}
              </DetailMeta>
              <DetailMeta label={t("currency")}>{o.currency}</DetailMeta>
            </dl>
          </Section.Content>

          <div className="overflow-x-auto border-t border-zinc-200 dark:border-white/10">
            <table className="min-w-full text-[13px]">
              <thead className="bg-zinc-50 text-left text-xs text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
                <tr>
                  <th
                    scope="col"
                    className="px-3 py-1.5 font-medium first:pl-(--row-start) last:pr-(--gutter)"
                  >
                    {t("lineDescription")}
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-1.5 text-right font-medium first:pl-(--row-start) last:pr-(--gutter)"
                  >
                    {t("quantity")}
                  </th>
                  {progress && showProgress && (
                    <th
                      scope="col"
                      className="hidden px-3 py-1.5 text-right font-medium first:pl-(--row-start) last:pr-(--gutter) sm:table-cell"
                    >
                      {t(`col.${progress}`)}
                    </th>
                  )}
                  {secondary && showProgress && (
                    <th
                      scope="col"
                      className="hidden px-3 py-1.5 text-right font-medium first:pl-(--row-start) last:pr-(--gutter) md:table-cell"
                    >
                      {t(`col.${secondary}`)}
                    </th>
                  )}
                  <th
                    scope="col"
                    className="hidden px-3 py-1.5 text-right font-medium first:pl-(--row-start) last:pr-(--gutter) sm:table-cell"
                  >
                    {t("unitPrice")}
                  </th>
                  <th
                    scope="col"
                    className="hidden px-3 py-1.5 font-medium first:pl-(--row-start) last:pr-(--gutter) lg:table-cell"
                  >
                    {t("tax")}
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-1.5 text-right font-medium first:pl-(--row-start) last:pr-(--gutter)"
                  >
                    {t("lineTotal")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
                {lines.map((line) => {
                  const rate = line.taxRateId ? taxRates.get(line.taxRateId) : undefined;
                  const account = accounts.get(line.accountId);
                  return (
                    <tr key={line.id}>
                      <td className="px-3 py-1.5 first:pl-(--row-start) last:pr-(--gutter)">
                        <p className="text-zinc-900 dark:text-white">{line.description}</p>
                        {account && (
                          <p className="text-xs leading-tight text-zinc-500 dark:text-zinc-400">
                            {accountLabel(account)}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-1.5 text-right text-zinc-600 tabular-nums first:pl-(--row-start) last:pr-(--gutter) dark:text-zinc-300">
                        {format.number(Number(line.quantity))}
                      </td>
                      {progress && showProgress && (
                        <td className="hidden px-3 py-1.5 text-right text-zinc-600 tabular-nums first:pl-(--row-start) last:pr-(--gutter) sm:table-cell dark:text-zinc-300">
                          {format.number(Number(line[`${progress}Quantity`] ?? 0))}
                        </td>
                      )}
                      {secondary && showProgress && (
                        <td className="hidden px-3 py-1.5 text-right text-zinc-600 tabular-nums first:pl-(--row-start) last:pr-(--gutter) md:table-cell dark:text-zinc-300">
                          {format.number(Number(line[`${secondary}Quantity`] ?? 0))}
                        </td>
                      )}
                      <td className="hidden px-3 py-1.5 text-right text-zinc-600 tabular-nums first:pl-(--row-start) last:pr-(--gutter) sm:table-cell dark:text-zinc-300">
                        {formatMoney(line.unitPrice, o.currency)}
                      </td>
                      <td className="hidden px-3 py-1.5 text-zinc-600 first:pl-(--row-start) last:pr-(--gutter) lg:table-cell dark:text-zinc-300">
                        {rate ? taxLabel(rate) : "—"}
                      </td>
                      <td className="px-3 py-1.5 text-right font-medium text-zinc-900 tabular-nums first:pl-(--row-start) last:pr-(--gutter) dark:text-white">
                        {formatMoney(line.lineSubtotal, o.currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-4 border-t border-zinc-200 bg-zinc-50/60 py-3 pr-(--gutter) pl-(--row-start) sm:flex-row sm:justify-between dark:border-white/10 dark:bg-white/[0.02]">
            <div className="max-w-sm text-sm">
              {o.notes && (
                <>
                  <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                    {t("notes")}
                  </p>
                  <p className="mt-1 whitespace-pre-line text-zinc-700 dark:text-zinc-300">
                    {o.notes}
                  </p>
                </>
              )}
            </div>
            <dl className="w-full max-w-xs space-y-2 text-sm">
              <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                <dt>{t("subtotal")}</dt>
                <dd className="tabular-nums">{formatMoney(o.subtotal, o.currency)}</dd>
              </div>
              <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                <dt>{t("taxTotal")}</dt>
                <dd className="tabular-nums">{formatMoney(o.taxTotal, o.currency)}</dd>
              </div>
              <div className="flex justify-between border-t border-zinc-200 pt-3 text-base font-semibold text-zinc-900 dark:border-white/10 dark:text-white">
                <dt>{t("total")}</dt>
                <dd className="tabular-nums">{formatMoney(o.total, o.currency)}</dd>
              </div>
              {"downPaymentPaid" in o &&
                o.downPaymentPaid &&
                !new Decimal(o.downPaymentPaid).isZero() && (
                  <>
                    <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                      <dt>{t("downPaymentPaid")}</dt>
                      <dd className="tabular-nums">{formatMoney(o.downPaymentPaid, o.currency)}</dd>
                    </div>
                    <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                      <dt>{t("downPaymentBalance")}</dt>
                      <dd className="tabular-nums">
                        {formatMoney(o.downPaymentBalance ?? "0", o.currency)}
                      </dd>
                    </div>
                  </>
                )}
            </dl>
          </div>
        </Section>

        {kind === "purchase_order" && status !== "draft" && status !== "pending_approval" && (
          <FulfilmentSection kind="receipt" orderId={id} />
        )}
        {kind === "sales_order" && status !== "draft" && (
          <FulfilmentSection kind="delivery" orderId={id} />
        )}
      </Section.Wrapper>

      <ConfirmDialog
        open={confirming === "convert"}
        onClose={() => setConfirming(null)}
        title={t("convertTitle", { number: o.number })}
        description={t("convertBody")}
        confirmLabel={t("convertSubmit")}
        onConfirm={async () => {
          const result = await run("convert", (key) => convertQuotation(id, key));
          if (!result.ok) return false;
          await refresh();
          toast.success(t("convertedToast", { number: result.data.number }));
          router.push(`/sales/orders/${encodeURIComponent(result.data.id)}`);
          return true;
        }}
      />
      <ConfirmDialog
        open={confirming === "cancel"}
        onClose={() => setConfirming(null)}
        title={t("cancelTitle", { number: o.number })}
        description={t(`cancelBody.${kind}`)}
        confirmLabel={t("cancelSubmit")}
        onConfirm={() =>
          simple<unknown>(
            "cancel",
            (key) =>
              kind === "sales_order" ? cancelSalesOrder(id, key) : cancelPurchaseOrder(id, key),
            "cancelledToast",
          )
        }
      />
      <ConfirmDialog
        open={confirming === "close"}
        onClose={() => setConfirming(null)}
        title={t("closeTitle", { number: o.number })}
        description={t("closeBody")}
        confirmLabel={t("closeSubmit")}
        onConfirm={() => simple("close", (key) => closePurchaseOrder(id, key), "closedToast")}
      />
      {creating && (kind === "sales_order" || kind === "purchase_order") && (
        <CreateFromOrderDialog kind={kind} orderId={id} onClose={() => setCreating(false)} />
      )}
    </PageContainer>
  );
}
