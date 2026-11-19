"use client";

import { ArrowLeftIcon } from "@heroicons/react/20/solid";
import { useTranslations } from "next-intl";
import { PartyName, useParty } from "@/components/finance/lookups";
import { Badge } from "@/components/ui/badge";
import { Can } from "@/components/ui/can";
import { Section, detailStyles } from "@/components/ui/detail";
import {
  EmptyState,
  PageContainer,
  PageHeader,
  QueryError,
  TableSkeleton,
} from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { useCrumbs } from "@/lib/breadcrumbs";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useWarehouses } from "@/lib/inventory";
import { RFQ_HREF, useRfq, useRfqComparison } from "@/lib/rfq";
import { DaysLate } from "./days-late";
import { RfqAwardButton } from "./rfq-award-button";
import { RfqStatusBadge } from "./status-badge";
import { DocumentMagnifyingGlassIcon } from "@heroicons/react/24/outline";

/** The quotes of one request side by side: price per line per vendor, totals and lead times. */
export function RfqComparison({ id }: { id: string }) {
  const t = useTranslations("rfq");
  const c = useCrumbs();
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const warehouses = useWarehouses();
  const rfq = useRfq(id);
  const comparison = useRfqComparison(id);
  const href = `${RFQ_HREF}/${encodeURIComponent(id)}`;
  const number = rfq.data?.number ?? "…";

  const open = rfq.data?.status === "sent" || rfq.data?.status === "awarded";
  const data = comparison.data;
  const vendors = data?.vendors ?? [];

  return (
    <PageContainer>
      <PageHeader
        title={t("comparisonTitle", { number })}
        description={t("comparisonDescription")}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {rfq.data && <RfqStatusBadge status={rfq.data.status} />}
            <TextLink href={href} variant="secondary">
              <ArrowLeftIcon aria-hidden="true" className="size-5" />
              {t("backToRfq")}
            </TextLink>
          </div>
        }
        crumbs={[...c.nav(RFQ_HREF), { label: number, href }, { label: t("comparison") }]}
      />

      <Section.Wrapper>
        <Section>
          {comparison.isPending ? (
            <TableSkeleton rows={4} />
          ) : comparison.isError ? (
            <QueryError error={comparison.error} onRetry={() => comparison.refetch()} />
          ) : vendors.length === 0 ? (
            <EmptyState
              icon={DocumentMagnifyingGlassIcon}
              title={t("noQuotes")}
              description={t("noQuotesBody")}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-zinc-200 text-left align-bottom dark:border-white/10">
                  <tr>
                    <th className={`${detailStyles.th} min-w-56 first:pl-(--row-start)`}>
                      {t("lineDescription")}
                    </th>
                    {vendors.map((vendor) => (
                      <th
                        key={vendor.quoteId}
                        className={`${detailStyles.th} min-w-44 text-right text-zinc-900 first:pl-(--row-start) dark:text-white`}
                      >
                        <span className="block truncate text-sm font-semibold">
                          <PartyName kind="ap" id={vendor.vendorId} />
                        </span>
                        <span className="mt-0.5 block text-xs font-normal text-zinc-500 dark:text-zinc-400">
                          {t("linesOffered", {
                            count: vendor.linesOffered,
                            total: data!.lines.length,
                          })}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                {data!.lines.map((line) => (
                  <tbody
                    key={line.rfqLineId}
                    className="divide-y divide-zinc-200 border-t border-zinc-200 dark:divide-white/10 dark:border-white/10"
                  >
                    <tr className="bg-zinc-50/60 dark:bg-white/[0.03]">
                      <td className={`${detailStyles.td} first:pl-(--row-start)`}>
                        <span className="block max-w-xs truncate font-medium">
                          {line.description}
                        </span>
                        <span className="text-xs text-zinc-500 dark:text-zinc-400">
                          {line.totalQuantity} {line.unit ?? ""}
                        </span>
                      </td>
                      {vendors.map((vendor) => {
                        const offer = line.offers.find((o) => o.quoteId === vendor.quoteId);
                        return (
                          <td
                            key={vendor.quoteId}
                            className={`${detailStyles.td} text-right tabular-nums`}
                          >
                            {offer ? (
                              <>
                                <span
                                  className={
                                    offer.isLowest
                                      ? "text-accent-700 dark:text-accent-300 font-semibold"
                                      : undefined
                                  }
                                >
                                  {formatMoney(offer.unitPriceAtRequestedQty, data!.currency)}
                                </span>
                                <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                                  {formatMoney(offer.lineNetTotal, data!.currency)}
                                </span>
                                {offer.belowMoq && <Badge tone="warning">{t("belowMoq")}</Badge>}
                              </>
                            ) : (
                              <span className="text-zinc-400">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                    {line.deliveries.map((delivery) => (
                      <tr key={delivery.rfqDeliveryId} className="align-top">
                        <td
                          className={`${detailStyles.td} text-xs text-zinc-500 first:pl-(--row-start) dark:text-zinc-400`}
                        >
                          <span className="tabular-nums">{delivery.quantity}</span>
                          {" · "}
                          {delivery.warehouseId
                            ? (warehouses.byId.get(delivery.warehouseId)?.name ?? "…")
                            : "—"}
                          {" · "}
                          {delivery.requiredDate ? formatDay(delivery.requiredDate) : "—"}
                        </td>
                        {vendors.map((vendor) => {
                          const offer = delivery.offers.find((o) => o.quoteId === vendor.quoteId);
                          return (
                            <td
                              key={vendor.quoteId}
                              className={`${detailStyles.td} text-right text-xs tabular-nums`}
                            >
                              {!offer || offer.notQuoted ? (
                                <span className="text-zinc-400">{t("notQuoted")}</span>
                              ) : (
                                <>
                                  <span className="block">
                                    {offer.quantityOffered}
                                    {offer.quantityVariance &&
                                      Number(offer.quantityVariance) !== 0 && (
                                        <span className="text-danger-700 dark:text-danger-400 ml-1">
                                          ({Number(offer.quantityVariance) > 0 ? "+" : ""}
                                          {offer.quantityVariance})
                                        </span>
                                      )}
                                  </span>
                                  {offer.promisedDate && (
                                    <span className="block text-zinc-500 dark:text-zinc-400">
                                      {offer.estimated && `${t("estimated")} `}
                                      {formatDay(offer.promisedDate)}
                                    </span>
                                  )}
                                  <DaysLate days={offer.daysLate} />
                                </>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                ))}
                <tfoot className="border-t border-zinc-300 dark:border-white/20">
                  <tr>
                    <th
                      scope="row"
                      className={`${detailStyles.td} text-left font-normal first:pl-(--row-start)`}
                    >
                      {t("goods")}
                    </th>
                    {vendors.map((vendor) => (
                      <td
                        key={vendor.quoteId}
                        className={`${detailStyles.td} text-right tabular-nums`}
                      >
                        {formatMoney(vendor.total, data!.currency)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th
                      scope="row"
                      className={`${detailStyles.td} text-left font-normal first:pl-(--row-start)`}
                    >
                      {t("freightRow")}
                    </th>
                    {vendors.map((vendor) => (
                      <td
                        key={vendor.quoteId}
                        className={`${detailStyles.td} text-right tabular-nums`}
                      >
                        {vendor.freightBundled
                          ? t("freightBundled")
                          : vendor.freightNotStated
                            ? t("freightNotStated")
                            : formatMoney(vendor.freightCost ?? "0", data!.currency)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th
                      scope="row"
                      className={`${detailStyles.td} text-left font-semibold first:pl-(--row-start)`}
                    >
                      {t("totalLanded")}
                    </th>
                    {vendors.map((vendor) => (
                      <td
                        key={vendor.quoteId}
                        className={`${detailStyles.td} text-right tabular-nums`}
                      >
                        <span className="font-semibold">
                          {formatMoney(vendor.totalLanded, data!.currency)}
                        </span>
                        {vendor.isLowestTotal && (
                          <span className="ml-2">
                            <Badge tone="success">{t("lowest")}</Badge>
                          </span>
                        )}
                        {vendor.landedCostExcludesBuyerTransport && (
                          <span className="block text-xs font-normal text-zinc-500 dark:text-zinc-400">
                            {t("landedExcludesTransport")}
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th
                      scope="row"
                      className={`${detailStyles.td} text-left font-normal first:pl-(--row-start)`}
                    >
                      {t("deliveryTermsOffered")}
                    </th>
                    {vendors.map((vendor) => (
                      <td key={vendor.quoteId} className={`${detailStyles.td} text-right`}>
                        {vendor.deliveryTerms
                          ? t(`deliveryTermsValue.${vendor.deliveryTerms}`)
                          : "—"}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th
                      scope="row"
                      className={`${detailStyles.td} text-left font-normal first:pl-(--row-start)`}
                    >
                      {t("leadTime")}
                    </th>
                    {vendors.map((vendor) => (
                      <td
                        key={vendor.quoteId}
                        className={`${detailStyles.td} text-right tabular-nums`}
                      >
                        {vendor.leadTimeDays == null
                          ? "—"
                          : t("days", { count: vendor.leadTimeDays })}
                      </td>
                    ))}
                  </tr>
                  {open && (
                    <Can>
                      <tr>
                        <td className={`${detailStyles.td} first:pl-(--row-start)`} />
                        {vendors.map((vendor) => {
                          const awarded = rfq.data?.awardedQuoteId === vendor.quoteId;
                          return (
                            <td
                              key={vendor.quoteId}
                              className={`${detailStyles.td} text-right first:pl-(--row-start)`}
                            >
                              {awarded ? (
                                <Badge tone="success">{t("awarded")}</Badge>
                              ) : (
                                <AwardCell
                                  rfqId={id}
                                  quoteId={vendor.quoteId}
                                  vendorId={vendor.vendorId}
                                />
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    </Can>
                  )}
                </tfoot>
              </table>
            </div>
          )}
        </Section>
      </Section.Wrapper>
    </PageContainer>
  );
}

function AwardCell({
  rfqId,
  quoteId,
  vendorId,
}: {
  rfqId: string;
  quoteId: string;
  vendorId: string;
}) {
  const vendor = useParty("ap", vendorId);
  return <RfqAwardButton rfqId={rfqId} quoteId={quoteId} vendorName={vendor.data?.name ?? "…"} />;
}
