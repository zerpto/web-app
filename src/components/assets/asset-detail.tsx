"use client";

import { ArchiveBoxXMarkIcon, PencilSquareIcon } from "@heroicons/react/20/solid";
import clsx from "clsx";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { useBill } from "@/components/finance/lookups";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DetailSection, DetailSplit, DetailStats, detailStyles } from "@/components/ui/detail";
import { QueryError } from "@/components/ui/page";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { depreciationPercent, useAsset, useAssetCategories } from "@/lib/assets";
import { ratePercent, useFormatDay, useFormatMoney, dayKey } from "@/lib/format";
import { DisposeAssetDialog, EditAssetDialog } from "./asset-dialogs";
import { AssetStatusBadge, DepreciationBar } from "./status-badges";

const LIST = "/accounting/assets";
const PROJECTED_PREVIEW = 12;

/** One asset: figures, details, disposal result and its depreciation schedule. */
export function AssetDetail({ id }: { id: string }) {
  const t = useTranslations("assetDetail");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const query = useAsset(id);
  const categories = useAssetCategories();
  const bill = useBill(query.data?.apInvoiceId ?? undefined);
  const [editing, setEditing] = useState(false);
  const [disposing, setDisposing] = useState(false);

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
        <BackLink href={LIST}>{t("back")}</BackLink>
        <DetailSection>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </DetailSection>
      </div>
    );
  }

  const asset = query.data;
  const category = categories.byId.get(asset.categoryId);
  const percent = depreciationPercent(asset);
  const disposed = asset.status === "disposed";

  return (
    <div className="space-y-3">
      <BackLink href={LIST}>{t("back")}</BackLink>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-white">
              {asset.name}
            </h1>
            <AssetStatusBadge status={asset.status} />
          </div>
          <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">
            {asset.code} · {category?.name ?? "…"}
            {asset.location && ` · ${asset.location}`}
          </p>
        </div>
        {!disposed && (
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => setEditing(true)}>
              <PencilSquareIcon aria-hidden="true" className="size-5" />
              {t("edit")}
            </Button>
            <Button variant="secondary" onClick={() => setDisposing(true)}>
              <ArchiveBoxXMarkIcon aria-hidden="true" className="size-5" />
              {t("dispose")}
            </Button>
          </div>
        )}
      </div>

      {asset.status === "fully_depreciated" && <Alert tone="info">{t("fullyDepreciated")}</Alert>}

      <DetailStats
        items={[
          {
            label: t("cost"),
            value: formatMoney(asset.acquisitionCost, asset.currency),
            note: formatDay(asset.acquisitionDate),
          },
          {
            label: t("accumulated"),
            value: formatMoney(asset.accumulatedDepreciation, asset.currency),
          },
          {
            label: t("bookValue"),
            value: formatMoney(asset.netBookValue, asset.currency),
            note: t("bookValueNote"),
          },
        ]}
      />

      <DetailSection className="py-3 pr-(--gutter) pl-(--row-start)">
        <div className="flex items-baseline justify-between gap-4 text-sm">
          <span className="font-medium text-zinc-900 dark:text-white">{t("progress")}</span>
          <span className="text-zinc-600 tabular-nums dark:text-zinc-400">
            {t("progressValue", { percent: Math.round(percent) })}
          </span>
        </div>
        <div className="mt-3">
          <DepreciationBar percent={percent} label={t("progress")} />
        </div>
      </DetailSection>

      <DetailSplit>
        <div className={detailStyles.block}>
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("details")}</h2>
          <dl className="mt-2 divide-y divide-zinc-200 text-sm dark:divide-white/10">
            <Row label={t("category")}>{category?.name ?? "—"}</Row>
            <Row label={t("method")}>
              {t(`methods.${asset.depreciationMethod}`)}
              {asset.depreciationMethod === "declining_balance" &&
                asset.decliningRate &&
                ` · ${ratePercent(asset.decliningRate).toString()}%`}
            </Row>
            <Row label={t("life")}>{t("lifeValue", { months: asset.usefulLifeMonths })}</Row>
            <Row label={t("salvage")}>{formatMoney(asset.salvageValue ?? "0", asset.currency)}</Row>
            <Row label={t("startDate")}>{formatDay(asset.depreciationStartDate)}</Row>
            {asset.apInvoiceId && (
              <Row label={t("source")}>
                <Link
                  href={`/purchases/bills/${encodeURIComponent(asset.apInvoiceId)}`}
                  className="text-brand-700 dark:text-brand-400 font-medium hover:underline"
                >
                  {bill.data?.number ?? t("viewBill")}
                </Link>
              </Row>
            )}
          </dl>
        </div>

        {asset.disposal ? (
          <div className={detailStyles.block}>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
                {t("disposal")}
              </h2>
              <Badge>{t(`types.${asset.disposal.type}`)}</Badge>
            </div>
            <dl className="mt-2 divide-y divide-zinc-200 text-sm dark:divide-white/10">
              <Row label={t("disposalDate")}>{formatDay(asset.disposal.disposalDate)}</Row>
              <Row label={t("proceeds")}>
                {formatMoney(asset.disposal.proceeds, asset.currency)}
              </Row>
              <Row label={Number(asset.disposal.gainLoss) < 0 ? t("loss") : t("gain")}>
                <span
                  className={clsx(
                    "font-semibold",
                    Number(asset.disposal.gainLoss) < 0
                      ? "text-danger-700 dark:text-danger-400"
                      : "text-accent-700 dark:text-accent-400",
                  )}
                >
                  {formatMoney(
                    Math.abs(Number(asset.disposal.gainLoss)).toString(),
                    asset.currency,
                  )}
                </span>
              </Row>
              <Row label={t("journal")}>
                <Link
                  href={`/accounting/journal/${encodeURIComponent(asset.disposal.journalEntryId)}`}
                  className="text-brand-700 dark:text-brand-400 font-medium hover:underline"
                >
                  {t("viewJournal")}
                </Link>
              </Row>
            </dl>
          </div>
        ) : null}
      </DetailSplit>

      <Schedule id={id} currency={asset.currency} />

      {editing && <EditAssetDialog asset={asset} onClose={() => setEditing(false)} />}
      {disposing && <DisposeAssetDialog asset={asset} onClose={() => setDisposing(false)} />}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-6 py-1.5 first:pt-0 last:pb-0">
      <dt className="text-zinc-600 dark:text-zinc-400">{label}</dt>
      <dd className="text-right text-zinc-900 dark:text-white">{children}</dd>
    </div>
  );
}

/** GET /v1/assets/{id}/schedule: posted months, then the projection to the end of life. */
function Schedule({ id, currency }: { id: string; currency: string }) {
  const t = useTranslations("assetDetail");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const query = useApiQuery("/v1/assets/{id}/schedule", { id }, (request) =>
    sdk.depreciation.getAssetSchedule(request),
  );
  const [showAll, setShowAll] = useState(false);

  const lines = query.data?.lines ?? [];
  const projected = lines.filter((line) => line.status === "projected");
  const visible = showAll
    ? lines
    : [
        ...lines.filter((line) => line.status === "posted"),
        ...projected.slice(0, PROJECTED_PREVIEW),
      ];
  const hidden = lines.length - visible.length;
  const cell = "px-3 py-2 whitespace-nowrap first:pl-(--row-start) last:pr-(--gutter)";

  return (
    <DetailSection>
      <h2 className="border-b border-zinc-200 py-2 pr-(--gutter) pl-(--row-start) text-sm font-semibold text-zinc-900 dark:border-white/10 dark:text-white">
        {t("schedule")}
      </h2>
      {query.isPending ? (
        <div aria-busy="true" className="h-40 animate-pulse bg-zinc-50 dark:bg-white/[0.02]" />
      ) : query.isError ? (
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      ) : lines.length === 0 ? (
        <p className="py-6 pr-(--gutter) pl-(--row-start) text-center text-sm text-zinc-600 dark:text-zinc-400">
          {t("scheduleEmpty")}
        </p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-zinc-50 text-left text-xs text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
                <tr>
                  <th scope="col" className={clsx(cell, "font-medium")}>
                    {t("period")}
                  </th>
                  <th scope="col" className={clsx(cell, "text-right font-medium")}>
                    {t("depreciation")}
                  </th>
                  <th
                    scope="col"
                    className={clsx(cell, "hidden text-right font-medium md:table-cell")}
                  >
                    {t("accumulated")}
                  </th>
                  <th scope="col" className={clsx(cell, "text-right font-medium")}>
                    {t("bookValue")}
                  </th>
                  <th scope="col" className={clsx(cell, "hidden font-medium sm:table-cell")}>
                    {t("scheduleStatus")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
                {visible.map((line) => (
                  <tr
                    key={dayKey(line.periodStart)}
                    className={
                      line.status === "projected" ? "text-zinc-500 dark:text-zinc-400" : undefined
                    }
                  >
                    <td className={cell}>
                      {format.dateTime(new Date(line.periodStart), {
                        month: "long",
                        year: "numeric",
                      })}
                    </td>
                    <td className={clsx(cell, "text-right tabular-nums")}>
                      {formatMoney(line.depreciation, currency)}
                    </td>
                    <td className={clsx(cell, "hidden text-right tabular-nums md:table-cell")}>
                      {formatMoney(line.accumulatedDepreciation, currency)}
                    </td>
                    <td
                      className={clsx(
                        cell,
                        "text-right tabular-nums",
                        line.status === "posted" && "font-medium text-zinc-900 dark:text-white",
                      )}
                    >
                      {formatMoney(line.netBookValue, currency)}
                    </td>
                    <td className={clsx(cell, "hidden sm:table-cell")}>
                      {line.status === "posted" ? (
                        line.journalEntryId ? (
                          <Link
                            href={`/accounting/journal/${encodeURIComponent(line.journalEntryId)}`}
                          >
                            <Badge tone="success">{t("posted")}</Badge>
                          </Link>
                        ) : (
                          <Badge tone="success">{t("posted")}</Badge>
                        )
                      ) : (
                        <Badge>{t("projected")}</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(hidden > 0 || showAll) && projected.length > PROJECTED_PREVIEW && (
            <div className="border-t border-zinc-200 py-2 pr-(--gutter) pl-(--row-start) text-center dark:border-white/10">
              <Button variant="ghost" size="sm" onClick={() => setShowAll((value) => !value)}>
                {showAll ? t("showFewer") : t("showAll", { count: hidden })}
              </Button>
            </div>
          )}
        </>
      )}
    </DetailSection>
  );
}
