"use client";

import { ArchiveBoxIcon, CubeIcon, PencilSquareIcon, PlusIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { RowMenu } from "@/components/ui/row-menu";
import { SearchField } from "@/components/ui/search-field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { archiveItem } from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import type { components } from "@/lib/api/schema";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useTaxRates } from "@/lib/finance";
import { useFormatMoney } from "@/lib/format";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { ActiveBadge } from "./status-badges";

type Item = components["schemas"]["Item"];
type StatusFilter = "active" | "archived" | "all";

/** /v1/items: list, search, create, edit, archive. */
export function ItemsPage() {
  const t = useTranslations("items");
  const tc = useTranslations("common");
  const tf = useTranslations("finance.statusFilter");
  const formatMoney = useFormatMoney();
  const router = useRouter();
  const { byId: taxRates } = useTaxRates();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("active");
  const q = useDebouncedValue(search.trim());
  const [archiving, setArchiving] = useState<Item | null>(null);

  const list = useCursorList("/v1/items", {
    filters: { ...(q && { q }), ...(status !== "all" && { status }) },
  });

  const columns: Column<Item>[] = [
    {
      id: "name",
      header: t("name"),
      cell: (item) => (
        <div className="min-w-0">
          <Link
            href={`/catalog/items/${encodeURIComponent(item.id)}/edit`}
            className="flex items-center gap-2 text-left font-medium text-zinc-900 hover:text-brand-700 hover:underline dark:text-white dark:hover:text-brand-400"
          >
            {item.name}
            <ActiveBadge status={item.status} />
          </Link>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{item.sku}</p>
        </div>
      ),
    },
    {
      id: "type",
      header: t("type"),
      hideBelow: "md",
      cell: (item) => (
        <span className="flex items-center gap-2">
          <Badge>{t(item.type)}</Badge>
          {item.is_stocked && <Badge tone="brand">{t("stocked")}</Badge>}
        </span>
      ),
    },
    {
      id: "sales",
      header: t("salesPrice"),
      align: "right",
      cell: (item) =>
        item.sales_price ? formatMoney(item.sales_price.amount, item.sales_price.currency) : "—",
    },
    {
      id: "purchase",
      header: t("purchasePrice"),
      align: "right",
      hideBelow: "sm",
      cell: (item) =>
        item.purchase_price ? formatMoney(item.purchase_price.amount, item.purchase_price.currency) : "—",
    },
    {
      id: "tax",
      header: t("taxRate"),
      hideBelow: "lg",
      cell: (item) => {
        const rate = item.tax_rate_id ? taxRates.get(item.tax_rate_id) : undefined;
        return <span className="text-zinc-600 dark:text-zinc-300">{rate?.name ?? "—"}</span>;
      },
    },
    {
      id: "actions",
      header: tc("actions"),
      srOnly: true,
      align: "right",
      cell: (item) => (
        <RowMenu
          items={[
            { label: tc("edit"), icon: PencilSquareIcon, onClick: () => router.push(`/catalog/items/${encodeURIComponent(item.id)}/edit`) },
            {
              label: tc("archive"),
              icon: ArchiveBoxIcon,
              tone: "danger",
              onClick: () => setArchiving(item),
              hidden: item.status === "archived",
            },
          ]}
        />
      ),
    },
  ];

  const createButton = (
    <Link href="/catalog/items/new" className={buttonStyles("primary")}>
      <PlusIcon aria-hidden="true" className="size-5" />
      {t("create")}
    </Link>
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} actions={createButton} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchField value={search} onChange={setSearch} placeholder={t("searchPlaceholder")} label={tc("search")} />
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
      </div>
      <DataTable
        list={list}
        columns={columns}
        rowKey={(item) => item.id}
        filtered={Boolean(q) || status !== "active"}
        empty={<EmptyState icon={CubeIcon} title={t("empty")} description={t("emptyBody")} action={createButton} />}
      />
      <ArchiveItemDialog item={archiving} onClose={() => setArchiving(null)} />
    </div>
  );
}

function ArchiveItemDialog({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const t = useTranslations("items");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();

  return (
    <ConfirmDialog
      open={item !== null}
      onClose={onClose}
      title={item ? t("archiveTitle", { name: item.name }) : ""}
      description={t("archiveBody")}
      confirmLabel={t("archiveSubmit")}
      onConfirm={async () => {
        if (!item) return true;
        const result = await archiveItem(item.id);
        if (!result.ok) {
          toast.error(errorMessage(result));
          return false;
        }
        await invalidateResource(queryClient, "/v1/items");
        toast.success(t("archived", { name: item.name }));
        return true;
      }}
    />
  );
}
