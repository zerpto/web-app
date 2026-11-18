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
import { useFormatMoney } from "@/lib/format";
import { RFQ_HREF, useRfq, useRfqComparison } from "@/lib/rfq";
import { RfqAwardButton } from "./rfq-award-button";
import { RfqStatusBadge } from "./status-badge";
import { DocumentMagnifyingGlassIcon } from "@heroicons/react/24/outline";

/** The quotes of one request side by side: price per line per vendor, totals and lead times. */
export function RfqComparison({ id }: { id: string }) {
  const t = useTranslations("rfq");
  const c = useCrumbs();
  const formatMoney = useFormatMoney();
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
                    <th className={`${detailStyles.th} min-w-56`}>{t("lineDescription")}</th>
                    {vendors.map((vendor) => (
                      <th
                        key={vendor.quoteId}
                        className={`${detailStyles.th} min-w-44 text-right text-zinc-900 dark:text-white`}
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
                <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
                  {data!.lines.map((line) => (
                    <tr key={line.rfqLineId}>
                      <td className={detailStyles.td}>
                        <span className="block max-w-xs truncate">{line.description}</span>
                        <span className="text-xs text-zinc-500 dark:text-zinc-400">
                          {t("quantityShort", { quantity: line.quantity })}
                        </span>
                      </td>
                      {vendors.map((vendor) => {
                        const offer = line.offers.find((o) => o.quoteId === vendor.quoteId);
                        return (
                          <td
                            key={vendor.quoteId}
                            className={`${detailStyles.td} text-right tabular-nums`}
                          >
                            {offer && offer.unitPrice ? (
                              <>
                                <span
                                  className={
                                    offer.isLowest
                                      ? "text-accent-700 dark:text-accent-300 font-semibold"
                                      : undefined
                                  }
                                >
                                  {formatMoney(offer.unitPrice, data!.currency)}
                                </span>
                                <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                                  {formatMoney(offer.lineTotal, data!.currency)}
                                </span>
                              </>
                            ) : (
                              <span className="text-zinc-400">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-zinc-300 dark:border-white/20">
                  <tr>
                    <th scope="row" className={`${detailStyles.td} text-left font-semibold`}>
                      {t("total")}
                    </th>
                    {vendors.map((vendor) => (
                      <td
                        key={vendor.quoteId}
                        className={`${detailStyles.td} text-right tabular-nums`}
                      >
                        <span className="font-semibold">
                          {formatMoney(vendor.total, data!.currency)}
                        </span>
                        {vendor.isLowestTotal && (
                          <span className="ml-2">
                            <Badge tone="success">{t("lowest")}</Badge>
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th scope="row" className={`${detailStyles.td} text-left font-normal`}>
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
                        <td className={detailStyles.td} />
                        {vendors.map((vendor) => {
                          const awarded = rfq.data?.awardedQuoteId === vendor.quoteId;
                          return (
                            <td key={vendor.quoteId} className={`${detailStyles.td} text-right`}>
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
