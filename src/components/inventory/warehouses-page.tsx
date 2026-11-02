"use client";

import {
  ArchiveBoxIcon,
  BuildingStorefrontIcon,
  PencilSquareIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { ActiveBadge } from "@/components/finance/status-badges";
import { buttonStyles } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { type Column, DataTable } from "@/components/ui/data-table";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { RowMenu } from "@/components/ui/row-menu";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { invalidateResource } from "@/lib/api/invalidate";
import { archiveWarehouse } from "@/lib/api/operations-api";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import type { Warehouse } from "@/lib/inventory";

/** /v1/inventory/warehouses: where stock is kept. */
export function WarehousesPage() {
  const t = useTranslations("warehouses");
  const tc = useTranslations("common");
  const router = useRouter();
  const pathname = usePathname();
  // Opening a record keeps the list's search and filters in the URL.
  const params = useSearchParams().toString();
  const search = params ? `?${params}` : "";
  const [status, setStatus] = useState<"active" | "archived">("active");
  const [archiving, setArchiving] = useState<Warehouse | null>(null);
  const list = useCursorList("/v1/inventory/warehouses", { filters: { status } });

  const columns: Column<Warehouse>[] = [
    {
      id: "name",
      header: t("name"),
      cell: (warehouse) => (
        <div className="min-w-0">
          <Link
            href={`/inventory/warehouses/${encodeURIComponent(warehouse.id)}${search}`}
            // Re-opening the record that is already open would refresh the route and drop its side panel.
            onClick={(event) => {
              if (pathname === `/inventory/warehouses/${encodeURIComponent(warehouse.id)}`)
                event.preventDefault();
            }}
            className="hover:text-brand-700 dark:hover:text-brand-400 flex items-center gap-2 text-left font-medium text-zinc-900 hover:underline dark:text-white"
          >
            {warehouse.name}
            <ActiveBadge status={warehouse.status} />
          </Link>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{warehouse.code}</p>
        </div>
      ),
    },
    {
      id: "address",
      header: t("address"),
      hideBelow: "md",
      cell: (warehouse) => (
        <span className="text-zinc-600 dark:text-zinc-300">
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
    <Link href="/inventory/warehouses/new" className={buttonStyles("primary")}>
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
          { value: "active", label: t("active") },
          { value: "archived", label: t("archived") },
        ]}
      />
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
        empty={
          <EmptyState
            icon={BuildingStorefrontIcon}
            title={t("empty")}
            description={t("emptyBody")}
            action={createButton}
          />
        }
      />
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
