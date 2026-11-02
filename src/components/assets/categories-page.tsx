"use client";

import {
  ArchiveBoxArrowDownIcon,
  ArchiveBoxIcon,
  PencilSquareIcon,
  PlusIcon,
  Squares2X2Icon,
} from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ActiveBadge } from "@/components/finance/status-badges";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { type Column, DataTable } from "@/components/ui/data-table";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { RowMenu } from "@/components/ui/row-menu";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { updateAssetCategory } from "@/lib/api/assets-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import type { AssetCategory } from "@/lib/assets";
import { accountLabel, useAccounts } from "@/lib/finance";
import { ratePercent } from "@/lib/format";
import { useUrlParam } from "@/lib/use-url-state";

const STATUS_FILTERS = ["active", "archived", "all"] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];

/** /v1/assets/categories: depreciation defaults and GL accounts per kind of asset. */
export function AssetCategoriesPage() {
  const t = useTranslations("assetCategories");
  const tc = useTranslations("common");
  const tf = useTranslations("finance.statusFilter");
  const router = useRouter();
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const { byId: accounts } = useAccounts();
  const [status, setStatus] = useUrlParam<StatusFilter>("status", "active", STATUS_FILTERS);
  const [archiving, setArchiving] = useState<AssetCategory | null>(null);

  const list = useCursorList("/v1/assets/categories", {
    filters: { ...(status !== "all" && { status }) },
  });
  const editHref = (category: AssetCategory) =>
    `/catalog/asset-categories/${encodeURIComponent(category.id)}/edit`;

  async function restore(category: AssetCategory) {
    const result = await updateAssetCategory(category.id, { status: "active" });
    if (!result.ok) {
      toast.error(errorMessage(result));
      return;
    }
    await invalidateResource(queryClient, "/v1/assets/categories");
    toast.success(t("restored", { name: category.name }));
  }

  const columns: Column<AssetCategory>[] = [
    {
      id: "name",
      header: t("name"),
      cell: (category) => (
        <Link
          href={editHref(category)}
          className="hover:text-brand-700 dark:hover:text-brand-400 flex items-center gap-2 font-medium text-zinc-900 hover:underline dark:text-white"
        >
          {category.name}
          <ActiveBadge status={category.status} />
        </Link>
      ),
    },
    {
      id: "method",
      header: t("method"),
      hideBelow: "sm",
      cell: (category) => (
        <div>
          <Badge>{t(`methods.${category.depreciationMethod}`)}</Badge>
          {category.depreciationMethod === "declining_balance" && category.decliningRate && (
            <span className="ml-2 text-xs text-zinc-500 dark:text-zinc-400">
              {ratePercent(category.decliningRate).toString()}%
            </span>
          )}
        </div>
      ),
    },
    {
      id: "life",
      header: t("life"),
      hideBelow: "md",
      cell: (category) => t("lifeValue", { months: category.usefulLifeMonths }),
    },
    {
      id: "account",
      header: t("assetAccount"),
      hideBelow: "lg",
      cell: (category) => {
        const account = accounts.get(category.assetAccountId);
        return (
          <span className="text-zinc-600 dark:text-zinc-300">
            {account ? accountLabel(account) : "—"}
          </span>
        );
      },
    },
    {
      id: "actions",
      header: tc("actions"),
      srOnly: true,
      align: "right",
      cell: (category) => (
        <RowMenu
          items={[
            {
              label: tc("edit"),
              icon: PencilSquareIcon,
              onClick: () => router.push(editHref(category)),
            },
            {
              label: tc("archive"),
              icon: ArchiveBoxIcon,
              tone: "danger",
              onClick: () => setArchiving(category),
              hidden: category.status === "archived",
            },
            {
              label: t("restore"),
              icon: ArchiveBoxArrowDownIcon,
              onClick: () => restore(category),
              hidden: category.status === "active",
            },
          ]}
        />
      ),
    },
  ];

  const createButton = (
    <Link href="/catalog/asset-categories/new" className={buttonStyles("primary")}>
      <PlusIcon aria-hidden="true" className="size-5" />
      {t("create")}
    </Link>
  );

  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} actions={createButton} />
      <SegmentedControl
        label={tc("status")}
        value={status}
        onChange={setStatus}
        options={[
          { value: "active", label: tf("active") },
          { value: "archived", label: tf("archived") },
          { value: "all", label: tf("all") },
        ]}
      />
      <DataTable
        list={list}
        columns={columns}
        rowKey={(category) => category.id}
        filtered={status !== "active"}
        empty={
          <EmptyState
            icon={Squares2X2Icon}
            title={t("empty")}
            description={t("emptyBody")}
            action={createButton}
          />
        }
      />
      <ConfirmDialog
        open={archiving !== null}
        onClose={() => setArchiving(null)}
        title={archiving ? t("archiveTitle", { name: archiving.name }) : ""}
        description={t("archiveBody")}
        confirmLabel={t("archiveSubmit")}
        onConfirm={async () => {
          if (!archiving) return true;
          const result = await updateAssetCategory(archiving.id, { status: "archived" });
          if (!result.ok) {
            toast.error(errorMessage(result));
            return false;
          }
          await invalidateResource(queryClient, "/v1/assets/categories");
          toast.success(t("archived", { name: archiving.name }));
          return true;
        }}
      />
    </PageContainer>
  );
}
