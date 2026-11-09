"use client";

import type { Item } from "@zerpto/sdk";
import { ArchiveBoxIcon, CubeIcon, PencilSquareIcon, PlusIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { TextLink } from "@/components/ui/text-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Section } from "@/components/ui/detail";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { RowMenu } from "@/components/ui/row-menu";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { archiveItem } from "@/lib/api/finance-api";
import { useCanManage } from "@/lib/permissions";
import { invalidateResource } from "@/lib/api/invalidate";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useCrumbs } from "@/lib/breadcrumbs";
import { useTaxRates } from "@/lib/finance";
import { useFormatMoney } from "@/lib/format";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { ActiveBadge } from "./status-badges";

type StatusFilter = "active" | "archived" | "all";

/** /v1/items: list, search, create, edit, archive. */
export function ItemsPage() {
  const t = useTranslations("items");
  const tc = useTranslations("common");
  const tf = useTranslations("finance.statusFilter");
  const c = useCrumbs();
  const formatMoney = useFormatMoney();
  const router = useRouter();
  const canManage = useCanManage();
  const pathname = usePathname();
  // Opening a record keeps the list's search and filters in the URL.
  const params = useSearchParams().toString();
  const listQuery = params ? `?${params}` : "";
  const { byId: taxRates } = useTaxRates();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("active");
  const q = useDebouncedValue(search.trim());
  const [type, setType] = useState<"all" | "goods" | "service">("all");
  const [stockedOnly, setStockedOnly] = useState(false);
  const [archiving, setArchiving] = useState<{ items: Item[]; clear?: () => void } | null>(null);

  const list = useCursorList("/v1/items", {
    filters: {
      ...(q && { q }),
      ...(status !== "all" && { status }),
      ...(type !== "all" && { type }),
      ...(stockedOnly && { isStocked: true }),
    },
  });

  const columns: Column<Item>[] = [
    {
      id: "name",
      header: t("name"),
      cell: (item) => (
        <div className="min-w-0">
          <TextLink
            href={`/catalog/items/${encodeURIComponent(item.id)}${listQuery}`}
            // Re-opening the record that is already open would refresh the route and drop its side panel.
            onClick={(event) => {
              if (pathname === `/catalog/items/${encodeURIComponent(item.id)}`)
                event.preventDefault();
            }}
            className="flex items-center gap-2 text-left font-medium"
          >
            {item.name}
            <ActiveBadge status={item.status} />
          </TextLink>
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
          {item.isStocked && <Badge tone="brand">{t("stocked")}</Badge>}
        </span>
      ),
    },
    {
      id: "sales",
      header: t("salesPrice"),
      align: "right",
      cell: (item) =>
        item.salesPrice ? formatMoney(item.salesPrice.amount, item.salesPrice.currency) : "—",
    },
    {
      id: "purchase",
      header: t("purchasePrice"),
      align: "right",
      hideBelow: "sm",
      cell: (item) =>
        item.purchasePrice
          ? formatMoney(item.purchasePrice.amount, item.purchasePrice.currency)
          : "—",
    },
    {
      id: "tax",
      header: t("taxRate"),
      hideBelow: "lg",
      cell: (item) => {
        const rate = item.taxRateId ? taxRates.get(item.taxRateId) : undefined;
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
            {
              label: tc("edit"),
              icon: PencilSquareIcon,
              onClick: () => router.push(`/catalog/items/${encodeURIComponent(item.id)}/edit`),
            },
            {
              label: tc("archive"),
              icon: ArchiveBoxIcon,
              tone: "danger",
              onClick: () => setArchiving({ items: [item] }),
              hidden: item.status === "archived",
            },
          ]}
        />
      ),
    },
  ];

  const createButton = (
    <TextLink href="/catalog/items/new" variant="primary">
      <PlusIcon aria-hidden="true" className="size-5" />
      {t("create")}
    </TextLink>
  );

  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={createButton}
        crumbs={c.nav("/catalog/items")}
      />
      <Section.Wrapper>
        <Section>
          <DataTable
            list={list}
            columns={columns}
            rowKey={(item) => item.id}
            // The row whose detail is open in the side panel.
            rowClassName={(item) =>
              pathname === `/catalog/items/${encodeURIComponent(item.id)}`
                ? "bg-brand-50/60 dark:bg-brand-500/10"
                : undefined
            }
            filtered={Boolean(q) || status !== "active" || type !== "all" || stockedOnly}
            isSearchable
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder={t("searchPlaceholder")}
            searchLabel={tc("search")}
            canSelect={(item) => item.status !== "archived"}
            bulkAction={
              canManage
                ? (selectedRows, clear) => (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setArchiving({ items: selectedRows, clear })}
                    >
                      <ArchiveBoxIcon aria-hidden="true" className="size-4" />
                      {tc("archive")}
                    </Button>
                  )
                : undefined
            }
            filters={
              <>
                <SegmentedControl
                  label={tc("status")}
                  size="sm"
                  value={status}
                  onChange={setStatus}
                  options={[
                    { value: "active", label: tf("active") },
                    { value: "archived", label: tf("archived") },
                    { value: "all", label: tf("all") },
                  ]}
                />
                <SegmentedControl
                  label={t("type")}
                  size="sm"
                  value={type}
                  onChange={setType}
                  options={[
                    { value: "all", label: tf("all") },
                    { value: "goods", label: t("goods") },
                    { value: "service", label: t("service") },
                  ]}
                />
                <CheckboxField
                  checked={stockedOnly}
                  onChange={setStockedOnly}
                  label={t("stockedOnly")}
                />
              </>
            }
            empty={
              <EmptyState
                icon={CubeIcon}
                title={t("empty")}
                description={t("emptyBody")}
                action={createButton}
              />
            }
          />
        </Section>
      </Section.Wrapper>
      <ArchiveItemsDialog
        items={archiving?.items ?? null}
        onClose={() => setArchiving(null)}
        onDone={() => archiving?.clear?.()}
      />
    </PageContainer>
  );
}

export function ArchiveItemsDialog({
  items,
  onClose,
  onDone,
}: {
  items: Item[] | null;
  onClose: () => void;
  onDone?: () => void;
}) {
  const t = useTranslations("items");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const single = items?.length === 1 ? items[0] : null;

  return (
    <ConfirmDialog
      open={Boolean(items && items.length > 0)}
      onClose={onClose}
      title={
        single
          ? t("archiveTitle", { name: single.name })
          : t("archiveBatchTitle", { count: items?.length ?? 0 })
      }
      description={single ? t("archiveBody") : t("archiveBatchBody")}
      confirmLabel={t("archiveSubmit")}
      onConfirm={async () => {
        if (!items || items.length === 0) return true;
        for (const item of items) {
          const result = await archiveItem(item.id);
          if (!result.ok) {
            toast.error(errorMessage(result));
            return false;
          }
        }
        await invalidateResource(queryClient, "/v1/items");
        toast.success(
          single
            ? t("archived", { name: single.name })
            : t("archivedBatch", { count: items.length }),
        );
        onDone?.();
        return true;
      }}
    />
  );
}
