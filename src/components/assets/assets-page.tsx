"use client";

import {
  BuildingOffice2Icon,
  CalendarDaysIcon,
  PlusIcon,
  Squares2X2Icon,
} from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { buttonStyles } from "@/components/ui/button";
import { type Column, DataTable } from "@/components/ui/data-table";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SelectField } from "@/components/ui/select-field";
import { Stat } from "@/components/ui/stat";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useCursorList } from "@/lib/api/use-cursor-list";
import {
  ASSET_STATUSES,
  type Asset,
  type AssetStatus,
  depreciationPercent,
  useAssetCategories,
} from "@/lib/assets";
import { today, useFormatDay, useFormatMoney, toDate } from "@/lib/format";
import { useUrlParam } from "@/lib/use-url-state";
import { AssetStatusBadge, DepreciationBar } from "./status-badges";

/** /v1/assets: the fixed-asset register with its totals. */
export function AssetsPage() {
  const t = useTranslations("assets");
  const tc = useTranslations("common");
  const ts = useTranslations("assets.status");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const categories = useAssetCategories();
  const [status, setStatus] = useUrlParam<AssetStatus | "all">("status", "all", [
    "all",
    ...ASSET_STATUSES,
  ]);
  const [category, setCategory] = useUrlParam("category", "");
  const noCategories = categories.isComplete && categories.categories.length === 0;

  const list = useCursorList("/v1/assets", {
    filters: { ...(status !== "all" && { status }), ...(category && { categoryId: category }) },
  });
  const totals = useApiQuery("/v1/reports/asset-register", { asOf: toDate(today()) }, (request) =>
    sdk.reports.getAssetRegister(request),
  );

  const columns: Column<Asset>[] = [
    {
      id: "name",
      header: t("name"),
      cell: (asset) => (
        <div className="min-w-0">
          <Link
            href={`/accounting/assets/${encodeURIComponent(asset.id)}`}
            className="hover:text-brand-700 dark:hover:text-brand-400 font-medium text-zinc-900 hover:underline dark:text-white"
          >
            {asset.name}
          </Link>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {asset.code}
            {asset.location && ` · ${asset.location}`}
          </p>
        </div>
      ),
    },
    {
      id: "category",
      header: t("category"),
      hideBelow: "lg",
      cell: (asset) => (
        <span className="text-zinc-600 dark:text-zinc-300">
          {categories.byId.get(asset.categoryId)?.name ?? "—"}
        </span>
      ),
    },
    {
      id: "acquired",
      header: t("acquired"),
      hideBelow: "xl",
      cell: (asset) => formatDay(asset.acquisitionDate),
    },
    {
      id: "cost",
      header: t("cost"),
      align: "right",
      hideBelow: "md",
      cell: (asset) => formatMoney(asset.acquisitionCost, asset.currency),
    },
    {
      id: "book",
      header: t("bookValue"),
      align: "right",
      cell: (asset) => (
        <div className="ml-auto w-32">
          <p className="font-medium text-zinc-900 tabular-nums dark:text-white">
            {formatMoney(asset.netBookValue, asset.currency)}
          </p>
          <div className="mt-1.5">
            <DepreciationBar percent={depreciationPercent(asset)} label={t("depreciatedBar")} />
          </div>
        </div>
      ),
    },
    {
      id: "status",
      header: tc("status"),
      hideBelow: "sm",
      cell: (asset) => <AssetStatusBadge status={asset.status} />,
    },
  ];

  const actions = (
    <>
      <Link href="/accounting/depreciation" className={buttonStyles("secondary")}>
        <CalendarDaysIcon aria-hidden="true" className="size-5" />
        {t("runDepreciation")}
      </Link>
      <Link href="/accounting/assets/new" className={buttonStyles("primary")}>
        <PlusIcon aria-hidden="true" className="size-5" />
        {t("create")}
      </Link>
    </>
  );

  return (
    <PageContainer wide>
      <PageHeader title={t("title")} description={t("description")} actions={actions} />

      {noCategories && (
        <Alert tone="info">
          {t("noCategories")}{" "}
          <Link
            href="/catalog/asset-categories/new"
            className="text-brand-700 dark:text-brand-400 font-medium underline"
          >
            {t("createCategory")}
          </Link>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          label={t("cost")}
          value={totals.data ? formatMoney(totals.data.totalCost, totals.data.currency) : "…"}
        />
        <Stat
          label={t("accumulated")}
          value={
            totals.data
              ? formatMoney(totals.data.totalAccumulatedDepreciation, totals.data.currency)
              : "…"
          }
        />
        <Stat
          label={t("bookValue")}
          value={
            totals.data ? formatMoney(totals.data.totalNetBookValue, totals.data.currency) : "…"
          }
          note={t("bookValueNote")}
        />
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <SegmentedControl
          label={tc("status")}
          value={status}
          onChange={setStatus}
          options={[
            { value: "all", label: tc("all") },
            ...ASSET_STATUSES.map((value) => ({ value, label: ts(value) })),
          ]}
        />
        <div className="flex w-full items-end gap-3 lg:max-w-sm">
          <div className="flex-1">
            <SelectField
              label={t("category")}
              value={category}
              onChange={setCategory}
              options={[{ value: "", label: t("allCategories") }, ...categories.options]}
            />
          </div>
          <Link
            href="/catalog/asset-categories"
            className={buttonStyles("ghost")}
            aria-label={t("manageCategories")}
            title={t("manageCategories")}
          >
            <Squares2X2Icon aria-hidden="true" className="size-5" />
          </Link>
        </div>
      </div>

      <DataTable
        list={list}
        columns={columns}
        rowKey={(asset) => asset.id}
        filtered={status !== "all" || Boolean(category)}
        empty={
          <EmptyState
            icon={BuildingOffice2Icon}
            title={t("empty")}
            description={t("emptyBody")}
            action={
              <Link href="/accounting/assets/new" className={buttonStyles("primary")}>
                <PlusIcon aria-hidden="true" className="size-5" />
                {t("create")}
              </Link>
            }
          />
        }
      />
    </PageContainer>
  );
}
