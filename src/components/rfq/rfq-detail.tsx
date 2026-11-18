"use client";

import {
  ArrowRightIcon,
  ChartBarIcon,
  NoSymbolIcon,
  PaperAirplaneIcon,
  PencilSquareIcon,
  PlusIcon,
} from "@heroicons/react/20/solid";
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
import { PageContainer, PageHeader, QueryError } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { invalidateOperations, invalidateResource } from "@/lib/api/invalidate";
import { cancelRfq, convertRfq, sendRfq } from "@/lib/api/operations-api";
import type { ActionResult } from "@/lib/api/result";
import { useCrumbs } from "@/lib/breadcrumbs";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { canQuote, RFQ_HREF, type RfqQuote, useRfq } from "@/lib/rfq";
import { useDocActions } from "@/lib/use-doc-actions";
import { RfqAwardButton } from "./rfq-award-button";
import { QuoteStatusBadge, RfqStatusBadge } from "./status-badge";

type Confirming = "send" | "cancel" | "convert";

/** One request for quotation: its lines, the vendors invited, their quotes and what to do next. */
export function RfqDetail({ id }: { id: string }) {
  const t = useTranslations("rfq");
  const c = useCrumbs();
  const router = useRouter();
  const queryClient = useQueryClient();
  const formatDay = useFormatDay();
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
            {rfq.notes && (
              <DetailMeta label={t("notes")} className="sm:col-span-2 lg:col-span-4">
                <span className="font-normal whitespace-pre-line">{rfq.notes}</span>
              </DetailMeta>
            )}
          </dl>
        </Section>

        <Section title={t("lines")}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-zinc-200 text-left text-zinc-500 dark:border-white/10 dark:text-zinc-400">
                <tr>
                  <th className={detailStyles.th}>{t("lineDescription")}</th>
                  <th className={`${detailStyles.th} text-right`}>{t("quantity")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
                {rfq.lines.map((line) => (
                  <tr key={line.id}>
                    <td className={detailStyles.td}>{line.description}</td>
                    <td className={`${detailStyles.td} text-right tabular-nums`}>
                      {line.quantity}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section
          title={t("vendors")}
          subtitle={status === "draft" ? t("draftVendorsHint") : undefined}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-zinc-200 text-left text-zinc-500 dark:border-white/10 dark:text-zinc-400">
                <tr>
                  <th className={detailStyles.th}>{t("vendor")}</th>
                  <th className={`${detailStyles.th} hidden lg:table-cell`}>{t("quoteDate")}</th>
                  <th className={`${detailStyles.th} hidden xl:table-cell`}>{t("validUntil")}</th>
                  <th className={`${detailStyles.th} hidden text-right xl:table-cell`}>
                    {t("leadTime")}
                  </th>
                  <th className={`${detailStyles.th} hidden text-right md:table-cell`}>
                    {t("total")}
                  </th>
                  <th className={detailStyles.th}>{t("quoteStatusLabel")}</th>
                  <th className={detailStyles.th}>
                    <span className="sr-only">{t("actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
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
                    />
                  );
                })}
              </tbody>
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
}: {
  rfqId: string;
  vendorId: string;
  quote: RfqQuote | undefined;
  canAward: boolean;
  canRecord: boolean;
  canEdit: boolean;
  currency: string;
}) {
  const t = useTranslations("rfq");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const vendor = useParty("ap", vendorId);
  const href = `${RFQ_HREF}/${encodeURIComponent(rfqId)}`;

  return (
    <tr>
      <td className={`${detailStyles.td} font-medium`}>
        <span className="block max-w-xs truncate">{vendor.data?.name ?? "…"}</span>
      </td>
      <td className={`${detailStyles.td} hidden lg:table-cell`}>
        {quote ? formatDay(quote.quoteDate) : "—"}
      </td>
      <td className={`${detailStyles.td} hidden xl:table-cell`}>
        {quote?.validUntil ? formatDay(quote.validUntil) : "—"}
      </td>
      <td className={`${detailStyles.td} hidden text-right tabular-nums xl:table-cell`}>
        {quote?.leadTimeDays == null ? "—" : t("days", { count: quote.leadTimeDays })}
      </td>
      <td className={`${detailStyles.td} hidden text-right tabular-nums md:table-cell`}>
        {quote ? formatMoney(quote.total, currency) : "—"}
      </td>
      <td className={detailStyles.td}>
        {quote ? (
          <QuoteStatusBadge status={quote.status} />
        ) : (
          <span className="text-zinc-500 dark:text-zinc-400">{t("noQuoteYet")}</span>
        )}
      </td>
      <td className={`${detailStyles.td} text-right whitespace-nowrap`}>
        <Can>
          <span className="inline-flex items-center gap-2">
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
          </span>
        </Can>
      </td>
    </tr>
  );
}
