"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { DetailMeta, detailStyles } from "@/components/ui/detail";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useWarehouses } from "@/lib/inventory";
import type { Rfq, RfqQuote } from "@/lib/rfq";
import { DaysLate } from "./days-late";

/** What one vendor quoted: freight and totals, then per line the price and each offered delivery. Shown inside the vendor's row on the RFQ page. */
export function QuoteDetail({ rfq, quote }: { rfq: Rfq; quote: RfqQuote }) {
  const t = useTranslations("rfq");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const warehouses = useWarehouses();
  const linesById = new Map(rfq.lines.map((line) => [line.id, line]));
  const th = detailStyles.th;
  const td = detailStyles.td;
  const money = (value: string | null) => (value == null ? "—" : formatMoney(value, rfq.currency));

  return (
    <>
      <dl className="grid gap-x-6 gap-y-3 px-4 py-3 sm:grid-cols-2 lg:grid-cols-5">
        <DetailMeta label={t("deliveryTermsOffered")}>
          {quote.deliveryTerms ? t(`deliveryTermsValue.${quote.deliveryTerms}`) : "—"}
        </DetailMeta>
        <DetailMeta label={t("goods")}>{money(quote.total)}</DetailMeta>
        <DetailMeta label={t("freightRow")}>
          {quote.freightIncludedInPrice
            ? t("freightBundled")
            : quote.freightCost == null
              ? t("freightNotStated")
              : money(quote.freightCost)}
        </DetailMeta>
        <DetailMeta label={t("totalLanded")}>
          <span className="font-semibold">{money(quote.totalLanded)}</span>
          {quote.deliveryTerms === "pickup" && (
            <span className="block text-xs font-normal text-zinc-500 dark:text-zinc-400">
              {t("landedExcludesTransport")}
            </span>
          )}
        </DetailMeta>
        {quote.notes && (
          <DetailMeta label={t("quoteNotes")} className="sm:col-span-2 lg:col-span-5">
            <span className="font-normal whitespace-pre-line">{quote.notes}</span>
          </DetailMeta>
        )}
      </dl>

      <div className="overflow-x-auto border-t border-zinc-200 dark:border-white/10">
        <table className="w-full min-w-[48rem] text-sm">
          <thead className="border-b border-zinc-200 text-left text-zinc-500 dark:border-white/10 dark:text-zinc-400">
            <tr>
              <th className={th}>{t("lineDescription")}</th>
              <th className={`${th} text-right`}>{t("priceAtQty")}</th>
              <th className={`${th} text-right`}>{t("offeredQuantity")}</th>
              <th className={`${th} text-right`}>{t("lineNetTotal")}</th>
              <th className={th}>{t("promised")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
            {quote.lines.map((line) => {
              const requested = linesById.get(line.rfqLineId);
              const offered = line.unitPrice != null;
              return (
                <tr key={line.id} className="align-top">
                  <td className={td}>
                    <span className="block max-w-xs truncate">{requested?.description ?? "…"}</span>
                    <span className="mt-1 flex flex-wrap gap-1">
                      {line.warnings.map((warning) => (
                        <Badge key={warning.code} tone="warning">
                          {t(`warning.${warning.code}`)}
                        </Badge>
                      ))}
                    </span>
                  </td>
                  <td className={`${td} text-right tabular-nums`}>
                    {offered ? money(line.effectiveUnitPriceExTax) : t("notOffered")}
                    {offered && line.appliedPriceBreakMinQuantity && (
                      <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                        {t("fromQuantity")} {line.appliedPriceBreakMinQuantity}
                      </span>
                    )}
                  </td>
                  <td className={`${td} text-right tabular-nums`}>
                    {offered ? line.totalOfferedQuantity : "—"}
                  </td>
                  <td className={`${td} text-right tabular-nums`}>
                    {offered ? money(line.lineNetTotal) : "—"}
                  </td>
                  <td className={td}>
                    {offered && (
                      <ul className="space-y-0.5">
                        {line.deliveries.map((delivery, i) => (
                          <li key={delivery.id ?? i} className="whitespace-nowrap">
                            {delivery.notQuoted ? (
                              <span className="text-zinc-500 dark:text-zinc-400">
                                {t("notQuoted")}
                              </span>
                            ) : (
                              <>
                                <span className="tabular-nums">{delivery.quantityOffered}</span>
                                {delivery.warehouseId &&
                                  ` · ${warehouses.byId.get(delivery.warehouseId)?.name ?? "…"}`}
                                {delivery.promisedDate
                                  ? ` · ${formatDay(delivery.promisedDate)}`
                                  : ""}{" "}
                                <DaysLate days={delivery.daysLate} />
                              </>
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
    </>
  );
}
