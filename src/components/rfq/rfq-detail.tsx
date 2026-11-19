"use client";

import {
  ArrowRightIcon,
  ChevronRightIcon,
  ArrowDownTrayIcon,
  ChartBarIcon,
  NoSymbolIcon,
  PaperAirplaneIcon,
  PencilSquareIcon,
  PlusIcon,
} from "@heroicons/react/20/solid";
import { Disclosure, DisclosureButton, DisclosurePanel } from "@headlessui/react";
import clsx from "clsx";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { PartyName, useParty } from "@/components/finance/lookups";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Can } from "@/components/ui/can";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DetailMeta, Section, detailStyles } from "@/components/ui/detail";
import { Card, PageContainer, PageHeader, QueryError } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { invalidateOperations, invalidateResource } from "@/lib/api/invalidate";
import { cancelRfq, convertRfq, getRfqVendorDocument, sendRfq } from "@/lib/api/operations-api";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import type { ActionResult } from "@/lib/api/result";
import { useCrumbs } from "@/lib/breadcrumbs";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useWarehouses } from "@/lib/inventory";
import { canQuote, RFQ_HREF, type Rfq, type RfqQuote, useRfq } from "@/lib/rfq";
import { useDocActions } from "@/lib/use-doc-actions";
import { RfqAwardButton } from "./rfq-award-button";
import { RfqDeliveriesSection, RfqWarehousesSection } from "./rfq-deliveries";
import { QuoteDetail } from "./rfq-quote-detail";
import { QuoteStatusBadge, RfqStatusBadge } from "./status-badge";

type Confirming = "send" | "cancel" | "convert";

/** One request for quotation: its lines, the vendors invited, their quotes and what to do next. */
export function RfqDetail({ id }: { id: string }) {
  const t = useTranslations("rfq");
  const c = useCrumbs();
  const router = useRouter();
  const queryClient = useQueryClient();
  const formatDay = useFormatDay();
  const warehouses = useWarehouses();
  const query = useRfq(id);
  const { run, busy } = useDocActions();
  const [confirming, setConfirming] = useState<Confirming | null>(null);

  if (query.isPending) {
    return (
      <div
        aria-busy="true"
        className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (query.isError) {
    return (
      <PageContainer>
        <Section>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </Section>
      </PageContainer>
    );
  }

  const rfq = query.data;
  const href = `${RFQ_HREF}/${encodeURIComponent(id)}`;
  const quotedVendors = new Set(rfq.quotes.map((quote) => quote.vendorId));
  const awarded = rfq.quotes.find((quote) => quote.id === rfq.awardedQuoteId);

  async function act<T>(
    name: Confirming,
    call: (key: string) => Promise<ActionResult<T>>,
    toastKey: "sentToast" | "cancelledToast" | "convertedToast",
    after?: (data: T) => void,
  ) {
    const result = await run(name, call);
    if (!result.ok) return false;
    await (name === "convert"
      ? invalidateOperations(queryClient)
      : invalidateResource(queryClient, "/v1/purchasing/rfqs"));
    toast.success(t(toastKey, { number: rfq.number }));
    after?.(result.data);
    return true;
  }

  const confirmCopy: Record<
    Confirming,
    { title: string; body: string; label: string; run: () => Promise<boolean> }
  > = {
    send: {
      title: t("sendTitle", { number: rfq.number }),
      body: t("sendBody", { count: rfq.vendorIds.length }),
      label: t("send"),
      run: () => act("send", (key) => sendRfq(id, key), "sentToast"),
    },
    cancel: {
      title: t("cancelTitle", { number: rfq.number }),
      body: rfq.status === "draft" ? t("cancelDraftBody") : t("cancelBody"),
      label: t("cancel"),
      run: () => act("cancel", (key) => cancelRfq(id, key), "cancelledToast"),
    },
    convert: {
      title: t("convertTitle", { number: rfq.number }),
      body: t("convertBody"),
      label: t("convert"),
      run: () =>
        act(
          "convert",
          (key) => convertRfq(id, key),
          "convertedToast",
          (order) => router.push(`/purchases/orders/${encodeURIComponent(order.id)}`),
        ),
    },
  };

  const status = rfq.status;

  return (
    <PageContainer>
      <PageHeader
        title={rfq.number}
        description={`${t("vendorCount", { count: rfq.vendorIds.length })} · ${formatDay(rfq.rfqDate)}`}
        crumbs={[...c.nav(RFQ_HREF), { label: rfq.number }]}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <RfqStatusBadge status={status} />
            <Can>
              {status === "draft" && (
                <>
                  <TextLink href={`${href}/edit`} variant="secondary">
                    <PencilSquareIcon aria-hidden="true" className="size-5" />
                    {t("edit")}
                  </TextLink>
                  <Button loading={busy === "send"} onClick={() => setConfirming("send")}>
                    <PaperAirplaneIcon aria-hidden="true" className="size-5" />
                    {t("send")}
                  </Button>
                </>
              )}
              {status === "awarded" && (
                <Button loading={busy === "convert"} onClick={() => setConfirming("convert")}>
                  <ArrowRightIcon aria-hidden="true" className="size-5" />
                  {t("convert")}
                </Button>
              )}
              {status !== "converted" && status !== "cancelled" && (
                <Button variant="danger" onClick={() => setConfirming("cancel")}>
                  <NoSymbolIcon aria-hidden="true" className="size-5" />
                  {t("cancel")}
                </Button>
              )}
            </Can>
            {rfq.quotes.length > 0 && (
              <TextLink href={`${href}/comparison`} variant="secondary">
                <ChartBarIcon aria-hidden="true" className="size-5" />
                {t("compare")}
              </TextLink>
            )}
          </div>
        }
      />

      <Section.Wrapper>
        {status === "converted" && rfq.purchaseOrderId && (
          <Section>
            <Section.Content>
              <Alert tone="info">
                {t("convertedNote")}{" "}
                <TextLink href={`/purchases/orders/${encodeURIComponent(rfq.purchaseOrderId)}`}>
                  {t("openOrder")}
                </TextLink>
              </Alert>
            </Section.Content>
          </Section>
        )}

        <Section>
          <dl className={`${detailStyles.grid} sm:grid-cols-2 lg:grid-cols-4`}>
            <DetailMeta label={t("rfqDate")}>{formatDay(rfq.rfqDate)}</DetailMeta>
            <DetailMeta label={t("replyBy")}>{formatDay(rfq.replyBy)}</DetailMeta>
            <DetailMeta label={t("currency")}>{rfq.currency}</DetailMeta>
            <DetailMeta label={t("awardedTo")}>
              {awarded ? <PartyName kind="ap" id={awarded.vendorId} /> : "—"}
            </DetailMeta>
            {rfq.contactUser && (
              <DetailMeta label={t("contactUser")}>{rfq.contactUser.name}</DetailMeta>
            )}
            {rfq.defaultRequiredDate && (
              <DetailMeta label={t("defaultRequiredDate")}>
                {formatDay(rfq.defaultRequiredDate)}
              </DetailMeta>
            )}
            {rfq.defaultWarehouseId && (
              <DetailMeta label={t("defaultWarehouse")}>
                {warehouses.byId.get(rfq.defaultWarehouseId)?.name ?? "…"}
              </DetailMeta>
            )}
            {rfq.paymentTermsDays != null && (
              <DetailMeta label={t("paymentTerms")}>
                {t("paymentTermsValue", { days: rfq.paymentTermsDays })}
              </DetailMeta>
            )}
            {rfq.deliveryTerms && (
              <DetailMeta label={t("deliveryTerms")}>
                {t(`deliveryTermsValue.${rfq.deliveryTerms}`)}
              </DetailMeta>
            )}
            {rfq.requestFreightBreakdown && (
              <DetailMeta label={t("requestFreight")}>{t("yes")}</DetailMeta>
            )}
            {rfq.notes && (
              <DetailMeta label={t("notes")} className="sm:col-span-2 lg:col-span-4">
                <span className="font-normal whitespace-pre-line">{rfq.notes}</span>
              </DetailMeta>
            )}
          </dl>
        </Section>

        <RfqDeliveriesSection rfq={rfq} />
        <RfqWarehousesSection rfq={rfq} />

        <Section
          title={t("vendors")}
          subtitle={status === "draft" ? t("draftVendorsHint") : undefined}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-zinc-200 text-left text-zinc-500 dark:border-white/10 dark:text-zinc-400">
                <tr>
                  <th className={`${detailStyles.th} first:pl-(--row-start)`}>{t("vendor")}</th>
                  <th className={`${detailStyles.th} hidden first:pl-(--row-start) lg:table-cell`}>
                    {t("quoteDate")}
                  </th>
                  <th className={`${detailStyles.th} hidden first:pl-(--row-start) xl:table-cell`}>
                    {t("validUntil")}
                  </th>
                  <th
                    className={`${detailStyles.th} hidden text-right first:pl-(--row-start) xl:table-cell`}
                  >
                    {t("leadTime")}
                  </th>
                  <th
                    className={`${detailStyles.th} hidden text-right first:pl-(--row-start) md:table-cell`}
                  >
                    {t("total")}
                  </th>
                  <th
                    className={`${detailStyles.th} hidden text-right first:pl-(--row-start) lg:table-cell`}
                  >
                    {t("totalLanded")}
                  </th>
                  <th className={`${detailStyles.th} first:pl-(--row-start)`}>
                    {t("quoteStatusLabel")}
                  </th>
                  <th className={`${detailStyles.th} first:pl-(--row-start)`}>
                    <span className="sr-only">{t("actions")}</span>
                  </th>
                </tr>
              </thead>
              <>
                {rfq.vendorIds.map((vendorId) => {
                  const quote = rfq.quotes.find((q) => q.vendorId === vendorId);
                  return (
                    <VendorRow
                      key={vendorId}
                      rfqId={id}
                      vendorId={vendorId}
                      quote={quote}
                      canAward={status === "sent" || status === "awarded"}
                      canRecord={canQuote(rfq) && !quotedVendors.has(vendorId)}
                      canEdit={canQuote(rfq)}
                      currency={rfq.currency}
                      rfq={rfq}
                    />
                  );
                })}
              </>
            </table>
          </div>
        </Section>
      </Section.Wrapper>

      {(["send", "cancel", "convert"] as const).map((name) => (
        <ConfirmDialog
          key={name}
          open={confirming === name}
          onClose={() => setConfirming(null)}
          title={confirmCopy[name].title}
          description={confirmCopy[name].body}
          confirmLabel={confirmCopy[name].label}
          onConfirm={confirmCopy[name].run}
        />
      ))}
    </PageContainer>
  );
}

function VendorRow({
  rfqId,
  vendorId,
  quote,
  canAward,
  canRecord,
  canEdit,
  currency,
  rfq,
}: {
  rfqId: string;
  vendorId: string;
  quote: RfqQuote | undefined;
  canAward: boolean;
  canRecord: boolean;
  canEdit: boolean;
  currency: string;
  rfq: Rfq;
}) {
  const t = useTranslations("rfq");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const vendor = useParty("ap", vendorId);
  const errorMessage = useApiErrorMessage();
  const [downloading, setDownloading] = useState(false);
  const href = `${RFQ_HREF}/${encodeURIComponent(rfqId)}`;

  // The PDF link is short-lived, so ask for a fresh one on every click.
  async function download() {
    setDownloading(true);
    const result = await getRfqVendorDocument(rfqId, vendorId);
    setDownloading(false);
    if (!result.ok) {
      toast.error(errorMessage(result));
      return;
    }
    const link = document.createElement("a");
    link.href = result.data.downloadUrl;
    link.download = result.data.filename;
    link.rel = "noopener noreferrer";
    link.target = "_blank";
    link.click();
  }

  return (
    <Disclosure
      as="tbody"
      className="border-b border-zinc-200 last:border-b-0 dark:border-white/10"
    >
      {({ open }) => (
        <>
          <tr>
            <td className={`${detailStyles.td} font-medium first:pl-(--row-start)`}>
              <span className="flex items-center gap-1.5">
                {quote ? (
                  <DisclosureButton
                    aria-label={t("toggleQuote", { vendor: vendor.data?.name ?? "…" })}
                    className="data-focus:outline-brand-600 -ml-1 grid size-6 shrink-0 place-items-center rounded-md text-zinc-500 hover:bg-zinc-100 focus:outline-none data-focus:outline-2 dark:text-zinc-400 dark:hover:bg-white/10"
                  >
                    <ChevronRightIcon
                      aria-hidden="true"
                      className={`size-4 transition-transform ${open ? "rotate-90" : ""}`}
                    />
                  </DisclosureButton>
                ) : (
                  <span aria-hidden="true" className="-ml-1 size-6 shrink-0" />
                )}
                <span className="block max-w-xs truncate">{vendor.data?.name ?? "…"}</span>
              </span>
            </td>
            <td className={`${detailStyles.td} hidden first:pl-(--row-start) lg:table-cell`}>
              {quote ? formatDay(quote.quoteDate) : "—"}
            </td>
            <td className={`${detailStyles.td} hidden first:pl-(--row-start) xl:table-cell`}>
              {quote?.validUntil ? formatDay(quote.validUntil) : "—"}
            </td>
            <td
              className={`${detailStyles.td} hidden text-right tabular-nums first:pl-(--row-start) xl:table-cell`}
            >
              {quote?.leadTimeDays == null ? "—" : t("days", { count: quote.leadTimeDays })}
            </td>
            <td
              className={`${detailStyles.td} hidden text-right tabular-nums first:pl-(--row-start) md:table-cell`}
            >
              {quote ? formatMoney(quote.total, currency) : "—"}
            </td>
            <td
              className={`${detailStyles.td} hidden text-right font-medium tabular-nums first:pl-(--row-start) lg:table-cell`}
            >
              {quote ? formatMoney(quote.totalLanded, currency) : "—"}
            </td>
            <td className={`${detailStyles.td} first:pl-(--row-start)`}>
              {quote ? (
                <QuoteStatusBadge status={quote.status} />
              ) : (
                <span className="text-zinc-500 dark:text-zinc-400">{t("noQuoteYet")}</span>
              )}
            </td>
            <td
              className={`${detailStyles.td} text-right whitespace-nowrap first:pl-(--row-start)`}
            >
              <span className="inline-flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  loading={downloading}
                  onClick={download}
                  aria-label={t("downloadPdfFor", { vendor: vendor.data?.name ?? "…" })}
                >
                  <ArrowDownTrayIcon aria-hidden="true" className="size-4" />
                  {t("downloadPdf")}
                </Button>
                <Can>
                  {quote && canEdit && (
                    <TextLink href={`${href}/quotes/${encodeURIComponent(quote.id)}/edit`}>
                      {t("editQuote")}
                    </TextLink>
                  )}
                  {!quote && canRecord && (
                    <TextLink href={`${href}/quotes/new?vendor=${encodeURIComponent(vendorId)}`}>
                      <PlusIcon aria-hidden="true" className="mr-1 inline size-4" />
                      {t("recordQuote")}
                    </TextLink>
                  )}
                  {quote && canAward && quote.status !== "awarded" && (
                    <RfqAwardButton
                      rfqId={rfqId}
                      quoteId={quote.id}
                      vendorName={vendor.data?.name ?? "…"}
                    />
                  )}
                </Can>
              </span>
            </td>
          </tr>
          {quote && (
            // Always mounted so it can animate; `inert` keeps a closed panel out of the tab order.
            <DisclosurePanel as="tr" static inert={!open}>
              <td colSpan={8} className="p-0">
                <div
                  className={clsx(
                    "grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none",
                    open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                  )}
                >
                  <div className="overflow-hidden bg-zinc-50 dark:bg-white/[0.02]">
                    <Section.Content>
                      <Card className="overflow-hidden">
                        <QuoteDetail rfq={rfq} quote={quote} />
                      </Card>
                    </Section.Content>
                  </div>
                </div>
              </td>
            </DisclosurePanel>
          )}
        </>
      )}
    </Disclosure>
  );
}
