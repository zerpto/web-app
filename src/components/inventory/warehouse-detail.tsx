"use client";

import { ArchiveBoxIcon, PencilSquareIcon } from "@heroicons/react/20/solid";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { ActiveBadge } from "@/components/finance/status-badges";
import { BackLink } from "@/components/ui/back-link";
import { Button, buttonStyles } from "@/components/ui/button";
import { Card, QueryError } from "@/components/ui/page";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { ArchiveWarehouseDialog } from "./warehouses-page";

/** One warehouse, read-only. Editing is a separate action. `embedded` is the side-panel version. */
export function WarehouseDetail({
  warehouseId,
  embedded = false,
}: {
  warehouseId: string;
  embedded?: boolean;
}) {
  const t = useTranslations("warehouses");
  const tc = useTranslations("common");
  const query = useApiQuery("/v1/inventory/warehouses/{id}", { id: warehouseId }, (request) =>
    sdk.warehouses.getWarehouse(request),
  );
  const [archiving, setArchiving] = useState(false);

  if (query.isPending) {
    return (
      <div
        aria-busy="true"
        className="h-64 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (query.isError) {
    return (
      <div className="space-y-6">
        {!embedded && <BackLink href="/inventory/warehouses">{t("title")}</BackLink>}
        <Card>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </Card>
      </div>
    );
  }

  const warehouse = query.data;
  const address = warehouse.address;
  const addressLines = [
    [address?.line1, address?.line2].filter(Boolean).join(", "),
    [address?.village, address?.subDistrict, address?.district].filter(Boolean).join(", "),
    [address?.province, address?.postalCode].filter(Boolean).join(" "),
    address?.country,
  ].filter(Boolean);

  return (
    <div className={embedded ? "space-y-4" : "space-y-6"}>
      {!embedded && <BackLink href="/inventory/warehouses">{t("title")}</BackLink>}

      <div
        className={
          embedded ? "space-y-3" : "flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
        }
      >
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1
              className={
                embedded
                  ? "text-lg font-semibold tracking-tight text-zinc-900 dark:text-white"
                  : "text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white"
              }
            >
              {warehouse.name}
            </h1>
            <ActiveBadge status={warehouse.status} />
          </div>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{warehouse.code}</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href={`/inventory/warehouses/${encodeURIComponent(warehouseId)}/edit?from=detail`}
            className={buttonStyles("secondary")}
          >
            <PencilSquareIcon aria-hidden="true" className="size-5" />
            {tc("edit")}
          </Link>
          {warehouse.status !== "archived" && (
            <Button variant="secondary" onClick={() => setArchiving(true)}>
              <ArchiveBoxIcon aria-hidden="true" className="size-5" />
              {tc("archive")}
            </Button>
          )}
        </div>
      </div>

      <Details embedded={embedded}>
        <dl className="text-sm">
          <dt className="text-xs text-zinc-500 dark:text-zinc-400">{t("address")}</dt>
          <dd className="mt-0.5 space-y-0.5 font-medium text-zinc-900 dark:text-white">
            {addressLines.length > 0
              ? addressLines.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))
              : "—"}
          </dd>
        </dl>
      </Details>

      <ArchiveWarehouseDialog
        warehouse={archiving ? warehouse : null}
        onClose={() => setArchiving(false)}
      />
    </div>
  );
}

/** The fields block: a card on a page, plain content in the side panel. */
function Details({ embedded, children }: { embedded: boolean; children: React.ReactNode }) {
  return embedded ? <div>{children}</div> : <Card className="p-6 sm:p-8">{children}</Card>;
}
