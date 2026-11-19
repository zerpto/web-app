"use client";

import {
  ArrowRightIcon,
  CheckCircleIcon,
  PaperAirplaneIcon,
  PencilSquareIcon,
} from "@heroicons/react/20/solid";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { useParty } from "@/components/finance/lookups";
import { OrderStatusBadge } from "@/components/orders/status-badges";
import { DaysLate } from "@/components/rfq/days-late";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Can } from "@/components/ui/can";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DetailMeta, Section, detailStyles } from "@/components/ui/detail";
import { PageContainer, PageHeader, QueryError } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { invalidateOperations } from "@/lib/api/invalidate";
import { convertQuotation, updateQuotation } from "@/lib/api/operations-api";
import type { ActionResult } from "@/lib/api/result";
import { taxLabel, useTaxRates } from "@/lib/finance";
import { dayKey, today, useFormatDay, useFormatMoney } from "@/lib/format";
import { QUOTATIONS_HREF, type Quotation, useQuotation } from "@/lib/quotations";
import { useDocActions } from "@/lib/use-doc-actions";

/** One quotation to a customer: its terms, each line with the deliveries offered, and the totals. */
export function QuotationDetail({ id }: { id: string }) {
  const t = useTranslations("quotation");
  const to = useTranslations("orders");
  const tr = useTranslations("rfq");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const queryClient = useQueryClient();
  const router = useRouter();
  const query = useQuotation(id);
  const customer = useParty("ar", query.data?.customerId);
  const { byId: taxRates } = useTaxRates();
  const { run, busy } = useDocActions();
  const [converting, setConverting] = useState(false);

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
      <PageContainer>
        <Section>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </Section>
      </PageContainer>
    );
  }

  const q: Quotation = query.data;
  const status = q.status;
  const money = (value: string | null) => (value == null ? "—" : formatMoney(value, q.currency));
  const expired = q.validUntil && dayKey(q.validUntil) < today() && status !== "converted";
  const th = `${detailStyles.th} first:pl-(--row-start)`;
  const cell = `${detailStyles.td} align-top first:pl-(--row-start)`;

  async function mark(name: "sent" | "accepted", toastKey: "markedSent" | "markedAccepted") {
    const result = await run(name, async (): Promise<ActionResult<unknown>> =>
      updateQuotation(id, { status: name }),
    );
    if (!result.ok) return;
    await invalidateOperations(queryClient);
    toast.success(to(toastKey, { number: q.number }));
  }

  return (
    <PageContainer>
      <PageHeader
        title={q.number}
        description={`${customer.data?.name ?? "…"} · ${formatDay(q.quoteDate)}`}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <OrderStatusBadge status={status} />
            <Can>
              {status === "draft" && (
                <TextLink
                  href={`${QUOTATIONS_HREF}/${encodeURIComponent(id)}/edit`}
                  variant="secondary"
                >
                  <PencilSquareIcon aria-hidden="true" className="size-5" />
                  {to("edit")}
                </TextLink>
              )}
              {status === "draft" && (
                <Button
                  variant="secondary"
                  loading={busy === "sent"}
                  onClick={() => mark("sent", "markedSent")}
                >
                  <PaperAirplaneIcon aria-hidden="true" className="size-5" />
                  {to("markSent")}
                </Button>
              )}
              {status === "sent" && (
                <Button
                  variant="secondary"
                  loading={busy === "accepted"}
                  onClick={() => mark("accepted", "markedAccepted")}
                >
                  <CheckCircleIcon aria-hidden="true" className="size-5" />
                  {to("markAccepted")}
                </Button>
              )}
              {(status === "draft" || status === "sent" || status === "accepted") && (
                <Button onClick={() => setConverting(true)}>
                  <ArrowRightIcon aria-hidden="true" className="size-5" />
                  {to("convert")}
                </Button>
              )}
            </Can>
          </div>
        }
      />

      <Section.Wrapper>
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
                {to("draftBannerTitle")}
              </p>
              <p className="mt-0.5 text-amber-800 dark:text-amber-300/80">
                {to("draftBannerBody.quotation")}
              </p>
            </div>
          </div>
        )}
        {expired && status !== "expired" && (
          <Section>
            <Section.Content>
              <Alert tone="info">{to("expiredNote")}</Alert>
            </Section.Content>
          </Section>
        )}
        {q.salesOrderId && (
          <Section>
            <Section.Content>
              <Alert tone="info">
                {to("convertedNote")}{" "}
                <TextLink href={`/sales/orders/${encodeURIComponent(q.salesOrderId)}`}>
                  {to("openSalesOrder")}
                </TextLink>
              </Alert>
            </Section.Content>
          </Section>
        )}

        <Section>
          <dl className={`${detailStyles.grid} sm:grid-cols-2 lg:grid-cols-4`}>
            <DetailMeta label={to("partyHeading.ar")}>
              {customer.data ? (
                <TextLink href="/sales/customers">{customer.data.name}</TextLink>
              ) : (
                "…"
              )}
            </DetailMeta>
            <DetailMeta label={to("date.quotation")}>{formatDay(q.quoteDate)}</DetailMeta>
            <DetailMeta label={to("secondDate.quotation")}>
              {q.validUntil ? formatDay(q.validUntil) : "—"}
            </DetailMeta>
            <DetailMeta label={to("currency")}>{q.currency}</DetailMeta>
            {q.paymentTermsDays != null && (
              <DetailMeta label={tr("paymentTerms")}>
                {tr("paymentTermsValue", { days: q.paymentTermsDays })}
              </DetailMeta>
            )}
            {q.deliveryTerms && (
              <DetailMeta label={tr("deliveryTermsOffered")}>
                {tr(`deliveryTermsValue.${q.deliveryTerms}`)}
              </DetailMeta>
            )}
            {q.leadTimeDays != null && (
              <DetailMeta label={tr("leadTime")}>
                {tr("days", { count: q.leadTimeDays })}
              </DetailMeta>
            )}
            {q.sampleAvailable && (
              <DetailMeta label={t("sampleAvailable")}>{q.sampleNote || tr("yes")}</DetailMeta>
            )}
            {q.rfqNumber && (
              <DetailMeta label={t("rfqNumber")}>
                {q.rfqNumber}
                {q.rfqDate && (
                  <span className="block text-xs font-normal text-zinc-500 dark:text-zinc-400">
                    {t("rfqDateShort", { date: formatDay(q.rfqDate) })}
                    {q.rfqReplyBy &&
                      ` · ${t("rfqReplyByShort", { date: formatDay(q.rfqReplyBy) })}`}
                  </span>
                )}
              </DetailMeta>
            )}
            {q.notes && (
              <DetailMeta label={to("notes")} className="sm:col-span-2 lg:col-span-4">
                <span className="font-normal whitespace-pre-line">{q.notes}</span>
              </DetailMeta>
            )}
          </dl>
        </Section>

        <Section title={t("items")}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] text-sm">
              <thead className="border-y border-zinc-200 text-left text-zinc-500 dark:border-white/10 dark:text-zinc-400">
                <tr>
                  <th className={th}>{to("lineDescription")}</th>
                  <th className={`${th} text-right`}>{tr("priceAtQty")}</th>
                  <th className={th}>{to("tax")}</th>
                  <th className={`${th} text-right`}>{tr("offeredQuantity")}</th>
                  <th className={`${th} text-right`}>{tr("lineNetTotal")}</th>
                  <th className={th}>{t("deliveries")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
                {q.lines.map((line, i) => {
                  const offered = line.unitPrice != null;
                  const rate = line.taxRateId ? taxRates.get(line.taxRateId) : undefined;
                  return (
                    <tr key={line.id}>
                      <td className={cell}>
                        <span className="block max-w-sm font-medium text-zinc-900 dark:text-white">
                          {line.rfqItemNo ?? i + 1}. {line.description}
                        </span>
                        {line.specification && (
                          <span className="block max-w-sm text-xs whitespace-pre-line text-zinc-500 dark:text-zinc-400">
                            {line.specification}
                          </span>
                        )}
                        <span className="mt-1 flex flex-wrap gap-1">
                          {line.alternativeForItemNo != null && (
                            <Badge>
                              {t("alternativeBadge", { no: line.alternativeForItemNo })}
                            </Badge>
                          )}
                          {line.warnings.map((warning) => (
                            <Badge key={warning.code} tone="warning">
                              {tr(`warning.${warning.code}`)}
                            </Badge>
                          ))}
                        </span>
                      </td>
                      <td className={`${cell} text-right tabular-nums`}>
                        {offered ? money(line.effectiveUnitPriceExTax) : tr("notOffered")}
                        {offered && line.appliedPriceBreakMinQuantity && (
                          <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                            {tr("fromQuantity")} {line.appliedPriceBreakMinQuantity}
                          </span>
                        )}
                        {offered && line.moq && (
                          <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                            {tr("moq")} {line.moq}
                          </span>
                        )}
                      </td>
                      <td className={cell}>
                        {rate ? taxLabel(rate) : "—"}
                        {line.taxIncluded && (
                          <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                            {tr("taxIncluded")}
                          </span>
                        )}
                      </td>
                      <td className={`${cell} text-right tabular-nums`}>
                        {offered
                          ? `${line.totalOfferedQuantity}${line.unit ? ` ${line.unit}` : ""}`
                          : "—"}
                      </td>
                      <td className={`${cell} text-right font-medium tabular-nums`}>
                        {offered ? money(line.lineNetTotal) : "—"}
                      </td>
                      <td className={cell}>
                        {line.deliveries.length === 0 ? (
                          <span className="text-zinc-500 dark:text-zinc-400">—</span>
                        ) : (
                          <ul className="space-y-1.5">
                            {line.deliveries.map((delivery, j) => (
                              <li key={delivery.id ?? j} className="text-[13px]">
                                {(delivery.shipToName || delivery.shipToAddress) && (
                                  <span className="block text-zinc-700 dark:text-zinc-300">
                                    {[delivery.shipToName, delivery.shipToAddress]
                                      .filter(Boolean)
                                      .join(" · ")}
                                  </span>
                                )}
                                <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                                  {t("requestedLine", {
                                    quantity: delivery.requestedQuantity ?? "—",
                                    date: delivery.requestedDate
                                      ? formatDay(delivery.requestedDate)
                                      : "—",
                                  })}
                                </span>
                                {delivery.notQuoted ? (
                                  <span className="text-zinc-500 dark:text-zinc-400">
                                    {tr("notQuoted")}
                                  </span>
                                ) : (
                                  <span>
                                    <span className="tabular-nums">{delivery.quantityOffered}</span>
                                    {delivery.promisedDate &&
                                      ` · ${formatDay(delivery.promisedDate)}`}{" "}
                                    <DaysLate days={delivery.daysLate} />
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end border-t border-zinc-200 bg-zinc-50/60 py-3 pr-(--gutter) pl-(--row-start) dark:border-white/10 dark:bg-white/[0.02]">
            <dl className="w-full max-w-xs space-y-2 text-sm">
              <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                <dt>{to("subtotal")}</dt>
                <dd className="tabular-nums">{money(q.subtotal)}</dd>
              </div>
              <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                <dt>{tr("freightRow")}</dt>
                <dd className="tabular-nums">
                  {q.freightIncludedInPrice
                    ? tr("freightBundled")
                    : q.freightNetTotal == null
                      ? tr("freightNotStated")
                      : money(q.freightNetTotal)}
                </dd>
              </div>
              <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
                <dt>{to("taxTotal")}</dt>
                <dd className="tabular-nums">{money(q.taxTotal)}</dd>
              </div>
              <div className="flex justify-between border-t border-zinc-200 pt-3 text-base font-semibold text-zinc-900 dark:border-white/10 dark:text-white">
                <dt>{tr("totalLanded")}</dt>
                <dd className="tabular-nums">{money(q.totalLanded)}</dd>
              </div>
              {q.deliveryTerms === "pickup" && (
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {tr("landedExcludesTransport")}
                </p>
              )}
            </dl>
          </div>
        </Section>
      </Section.Wrapper>

      <ConfirmDialog
        open={converting}
        onClose={() => setConverting(false)}
        title={to("convertTitle", { number: q.number })}
        description={to("convertBody")}
        confirmLabel={to("convertSubmit")}
        onConfirm={async () => {
          const result = await run("convert", (key) => convertQuotation(id, key));
          if (!result.ok) return false;
          await invalidateOperations(queryClient);
          toast.success(to("convertedToast", { number: result.data.number }));
          router.push(`/sales/orders/${encodeURIComponent(result.data.id)}`);
          return true;
        }}
      />
    </PageContainer>
  );
}
