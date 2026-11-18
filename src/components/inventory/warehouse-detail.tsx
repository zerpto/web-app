"use client";

import { ArchiveBoxIcon, PencilSquareIcon } from "@heroicons/react/20/solid";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ActiveBadge } from "@/components/finance/status-badges";
import { TextLink } from "@/components/ui/text-link";
import { Button } from "@/components/ui/button";
import { DetailMeta, Section, detailStyles } from "@/components/ui/detail";
import { PageContainer, PageHeader, QueryError } from "@/components/ui/page";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useCrumbs } from "@/lib/breadcrumbs";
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
  const c = useCrumbs();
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
      <PageContainer>
        <Section>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </Section>
      </PageContainer>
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

  const actions = (
    <div className="flex flex-wrap items-center gap-3">
      <ActiveBadge status={warehouse.status} />
      <TextLink
        href={`/inventory/warehouses/${encodeURIComponent(warehouseId)}/edit?from=detail`}
        variant="secondary"
      >
        <PencilSquareIcon aria-hidden="true" className="size-5" />
        {tc("edit")}
      </TextLink>
      {warehouse.status !== "archived" && (
        <Button variant="secondary" onClick={() => setArchiving(true)}>
          <ArchiveBoxIcon aria-hidden="true" className="size-5" />
          {tc("archive")}
        </Button>
      )}
    </div>
  );

  const details = (
    <Section>
      <dl className={`${detailStyles.grid} ${embedded ? "grid-cols-1" : "sm:grid-cols-3"}`}>
        <DetailMeta label={t("code")}>{warehouse.code}</DetailMeta>
        <DetailMeta label={t("address")} className={embedded ? undefined : "sm:col-span-2"}>
          {addressLines.length > 0
            ? addressLines.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))
            : "—"}
        </DetailMeta>
      </dl>
    </Section>
  );

  const dialog = (
    <ArchiveWarehouseDialog
      warehouse={archiving ? warehouse : null}
      onClose={() => setArchiving(false)}
    />
  );

  if (embedded) {
    return (
      <PageContainer>
        <Section.Wrapper>
          <Section>
            <Section.Content className="space-y-3">
              <h1 className={detailStyles.title}>{warehouse.name}</h1>
              {actions}
            </Section.Content>
          </Section>
          {details}
        </Section.Wrapper>
        {dialog}
      </PageContainer>
    );
  }

  return (
    <PageContainer>
      <PageHeader
        title={warehouse.name}
        description={warehouse.code}
        actions={actions}
        crumbs={[...c.nav("/inventory/warehouses"), { label: warehouse.name }]}
      />
      <Section.Wrapper>{details}</Section.Wrapper>
      {dialog}
    </PageContainer>
  );
}
