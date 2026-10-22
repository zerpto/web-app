"use client";

import { TruckIcon } from "@heroicons/react/24/outline";
import Link from "next/link";
import { useFormatter, useTranslations } from "next-intl";
import { ItemName, WarehouseName } from "@/components/inventory/lookups";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { DetailMeta, DetailSection, detailStyles } from "@/components/ui/detail";
import { QueryError } from "@/components/ui/page";
import { useAllRows } from "@/lib/api/use-cursor-list";
import { useFormatDay } from "@/lib/format";
import { OrderNumber, usePostFulfilment } from "./fulfilment";
import { PostStatusBadge } from "./status-badges";

/**
 * One delivery as a page. The API has no "get delivery" call, so it is found in the delivery list
 * (the same list the customer's Deliveries tab loads, so it is usually already cached).
 */
export function DeliveryDetail({
  id,
  backHref,
  backLabel,
}: {
  id: string;
  backHref: string;
  backLabel: string;
}) {
  const t = useTranslations("fulfilment");
  const format = useFormatter();
  const formatDay = useFormatDay();
  const { post, busy } = usePostFulfilment("delivery");
  const list = useAllRows("/v1/sales/deliveries");
  const delivery = list.rows.find((row) => row.id === id);

  if (!delivery) {
    if (list.isPending || !list.isComplete)
      return <div aria-busy="true" className="h-80 animate-pulse bg-zinc-100 dark:bg-white/5" />;
    return (
      <div className={detailStyles.stack}>
        <BackLink href={backHref}>{backLabel}</BackLink>
        <DetailSection>
          <QueryError error={list.error as never} onRetry={() => list.refetch()} />
        </DetailSection>
      </div>
    );
  }

  return (
    <div className={detailStyles.stack}>
      <BackLink href={backHref}>{backLabel}</BackLink>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className={`flex items-center gap-2 ${detailStyles.title}`}>
              <TruckIcon
                aria-hidden="true"
                className="text-brand-600 dark:text-brand-400 size-5 shrink-0"
              />
              {delivery.number}
            </h1>
            <PostStatusBadge status={delivery.status} />
          </div>
          <p className={detailStyles.subtitle}>
            {t("dialogBody.delivery", { date: formatDay(delivery.deliveryDate) })}
          </p>
        </div>
        {delivery.status === "draft" && (
          <Button loading={busy === `post:${delivery.id}`} onClick={() => post(delivery)}>
            {t("post.delivery")}
          </Button>
        )}
      </div>

      <DetailSection>
        <dl className={`${detailStyles.grid} sm:grid-cols-2 lg:grid-cols-4`}>
          <DetailMeta label={t("order.delivery")}>
            <OrderNumber kind="delivery" id={delivery.salesOrderId} />
          </DetailMeta>
          <DetailMeta label={t("warehouse")}>
            <WarehouseName id={delivery.warehouseId} />
          </DetailMeta>
          <DetailMeta label={t("date")}>{formatDay(delivery.deliveryDate)}</DetailMeta>
          <DetailMeta label={t("status")}>
            <PostStatusBadge status={delivery.status} />
          </DetailMeta>
        </dl>
      </DetailSection>

      <DetailSection>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200 text-[13px] dark:divide-white/10">
            <thead className="bg-zinc-50 text-left dark:bg-white/5">
              <tr>
                <th scope="col" className={`${detailStyles.th} text-zinc-500 dark:text-zinc-400`}>
                  {t("item")}
                </th>
                <th
                  scope="col"
                  className={`${detailStyles.th} text-right text-zinc-500 dark:text-zinc-400`}
                >
                  {t("quantity")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
              {delivery.lines.map((line) => (
                <tr key={line.id}>
                  <td className={`${detailStyles.td} text-zinc-900 dark:text-white`}>
                    <ItemName id={line.itemId} showSku />
                  </td>
                  <td
                    className={`${detailStyles.td} text-right text-zinc-700 tabular-nums dark:text-zinc-300`}
                  >
                    {format.number(Number(line.quantity))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DetailSection>

      {delivery.status === "draft" && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{t("draftNote.delivery")}</p>
      )}
      {delivery.journalEntryId && (
        <Link
          href={`/accounting/journal/${encodeURIComponent(delivery.journalEntryId)}`}
          className="text-brand-700 dark:text-brand-400 text-sm font-medium hover:underline"
        >
          {t("viewJournal")}
        </Link>
      )}
    </div>
  );
}
