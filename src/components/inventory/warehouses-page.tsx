"use client";

import {
  ArchiveBoxIcon,
  BuildingStorefrontIcon,
  PencilSquareIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ActiveBadge } from "@/components/finance/status-badges";
import { TextLink } from "@/components/ui/text-link";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Section } from "@/components/ui/detail";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { RowMenu } from "@/components/ui/row-menu";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { invalidateResource } from "@/lib/api/invalidate";
import { archiveWarehouse } from "@/lib/api/operations-api";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useCrumbs } from "@/lib/breadcrumbs";
import type { Warehouse } from "@/lib/inventory";
import { useUrlParam } from "@/lib/use-url-state";

/** /v1/inventory/warehouses: where stock is kept. */
export function WarehousesPage() {
  const t = useTranslations("warehouses");
  const tc = useTranslations("common");
  const c = useCrumbs();
  const router = useRouter();
  const pathname = usePathname();
  // Opening a record keeps the list's search and filters in the URL.
  const params = useSearchParams().toString();
  const search = params ? `?${params}` : "";
  const [status, setStatus] = useUrlParam<"active" | "archived">("status", "active", [
    "active",
    "archived",
  ]);
  const [archiving, setArchiving] = useState<Warehouse | null>(null);
  const list = useCursorList("/v1/inventory/warehouses", { filters: { status } });

  const columns: Column<Warehouse>[] = [
    {
      id: "name",
      header: t("name"),
      cell: (warehouse) => (
        <div className="min-w-0">
          <TextLink
            href={`/inventory/warehouses/${encodeURIComponent(warehouse.id)}${search}`}
            // Re-opening the record that is already open would refresh the route and drop its side panel.
            onClick={(event) => {
              if (pathname === `/inventory/warehouses/${encodeURIComponent(warehouse.id)}`)
                event.preventDefault();
            }}
            className="block truncate text-left font-medium"
          >
            {warehouse.name}
          </TextLink>
          <p className="text-xs text-zinc-500 lg:hidden dark:text-zinc-400">{warehouse.code}</p>
        </div>
      ),
    },
    {
      id: "code",
      header: t("code"),
      hideBelow: "lg",
      cell: (warehouse) => (
        <span className="text-zinc-600 dark:text-zinc-300">{warehouse.code}</span>
      ),
    },
    {
      id: "address",
      header: t("address"),
      hideBelow: "md",
      cell: (warehouse) => (
        <span className="block max-w-md truncate text-zinc-600 dark:text-zinc-300">
          {[
            warehouse.address?.line1,
            warehouse.address?.subDistrict,
            warehouse.address?.district,
            warehouse.address?.province,
          ]
            .filter(Boolean)
            .join(", ") || "—"}
        </span>
      ),
    },
    {
      id: "status",
      header: tc("status"),
      cell: (warehouse) => <ActiveBadge status={warehouse.status} />,
    },
    {
      id: "actions",
      header: tc("actions"),
      srOnly: true,
      align: "right",
      cell: (warehouse) => (
        <RowMenu
          items={[
            {
              label: tc("edit"),
              icon: PencilSquareIcon,
              onClick: () =>
                router.push(`/inventory/warehouses/${encodeURIComponent(warehouse.id)}/edit`),
            },
            {
              label: tc("archive"),
              icon: ArchiveBoxIcon,
              tone: "danger",
              hidden: warehouse.status === "archived",
              onClick: () => setArchiving(warehouse),
            },
          ]}
        />
      ),
    },
  ];

  const createButton = (
    <TextLink href="/inventory/warehouses/new" variant="primary">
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
        crumbs={c.nav("/inventory/warehouses")}
      />
      <Section.Wrapper>
        <Section>
          <DataTable
            list={list}
            columns={columns}
            rowKey={(warehouse) => warehouse.id}
            // The row whose detail is open in the side panel.
            rowClassName={(warehouse) =>
              pathname === `/inventory/warehouses/${encodeURIComponent(warehouse.id)}`
                ? "bg-brand-50/60 dark:bg-brand-500/10"
                : undefined
            }
            filtered={status !== "active"}
            filters={
              <SegmentedControl
                label={tc("status")}
                size="sm"
                value={status}
                onChange={setStatus}
                options={[
                  { value: "active", label: t("active") },
                  { value: "archived", label: t("archived") },
                ]}
              />
            }
            empty={
              <EmptyState
                icon={BuildingStorefrontIcon}
                title={t("empty")}
                description={t("emptyBody")}
                action={createButton}
              />
            }
          />
        </Section>
      </Section.Wrapper>
      <ArchiveWarehouseDialog warehouse={archiving} onClose={() => setArchiving(null)} />
    </PageContainer>
  );
}

export function ArchiveWarehouseDialog({
  warehouse,
  onClose,
}: {
  warehouse: Warehouse | null;
  onClose: () => void;
}) {
  const t = useTranslations("warehouses");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();

  return (
    <ConfirmDialog
      open={warehouse !== null}
      onClose={onClose}
      title={warehouse ? t("archiveTitle", { name: warehouse.name }) : ""}
      description={t("archiveBody")}
      confirmLabel={t("archiveSubmit")}
      onConfirm={async () => {
        if (!warehouse) return true;
        const result = await archiveWarehouse(warehouse.id);
        if (!result.ok) {
          toast.error(errorMessage(result));
          return false;
        }
        await invalidateResource(queryClient, "/v1/inventory/warehouses");
        toast.success(t("archivedToast", { name: warehouse.name }));
        return true;
      }}
    />
  );
}
