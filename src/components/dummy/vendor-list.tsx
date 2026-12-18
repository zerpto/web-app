"use client";

import { ListBulletIcon, PlusIcon } from "@heroicons/react/20/solid";
import { BuildingStorefrontIcon } from "@heroicons/react/24/outline";
import type Decimal from "decimal.js";
import { EyeIcon, PencilSquareIcon } from "@heroicons/react/16/solid";
import { Initials, RowMenu } from "@zerpto/ui";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { type Column, DataTable, type SortItem } from "@/components/ui/data-table";
import { Section } from "@/components/ui/detail";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextLink } from "@/components/ui/text-link";
import { useFormatMoney } from "@/lib/format";
import { PATH, VENDOR, VENDORS_PATH } from "./dummy-data";
import { matchesQuery, staticList } from "./line-table";
import { VendorLogo, vendorHref } from "./vendor-line";
import { vendorBalance, VENDORS } from "./vendor-records-data";
import type { VendorValues } from "./vendor-schema";
import { usePartyStatuses } from "./party-status-store";
import { usePartyArchive } from "./party-archive";

/** The day the sample is "now", as on the sales pages and the dashboard. */
const TODAY = "2026-12-11";
const LIST = `${VENDORS_PATH}`;

type Row = ReturnType<typeof vendorBalance> & { vendor: VendorValues };

const ROWS: Row[] = VENDORS.map((vendor) => ({ vendor, ...vendorBalance(vendor.code, TODAY) }));

const FILTERS = ["all", "active", "overdue", "archived"] as const;
type Filter = (typeof FILTERS)[number];

const inFilter = (row: Row, filter: Filter) =>
  filter === "all" ||
  (filter === "overdue" ? row.overdue.greaterThan(0) : row.vendor.status === filter);

const COMPARE: Record<string, (a: Row, b: Row) => number> = {
  name: (a, b) => a.vendor.name.localeCompare(b.vendor.name),
  code: (a, b) => a.vendor.code.localeCompare(b.vendor.code),
  terms: (a, b) => a.vendor.paymentTermsDays - b.vendor.paymentTermsDays,
  outstanding: (a, b) => a.outstanding.comparedTo(b.outstanding),
  overdue: (a, b) => a.overdue.comparedTo(b.overdue),
};

function sortRows(rows: Row[], sort: SortItem[]) {
  return [...rows].sort((a, b) => {
    for (const { id, direction } of sort) {
      const result = COMPARE[id](a, b);
      if (result !== 0) return direction === "asc" ? result : -result;
    }
    return 0;
  });
}

/** Only the vendor with documents has a view page; the others open their edit page. */
const href = (v: VendorValues) =>
  v.code === VENDOR.code ? vendorHref() : `${LIST}/${encodeURIComponent(v.code)}/edit`;

/** `/dummy/partner/vendors`: the sample vendors. `?filter=` opens a filter. */
export function VendorList() {
  const t = useTranslations("dummy.vendorList");
  const tf = useTranslations("dummy.vendorForm");
  const tr = useTranslations("dummy.vendor");
  const tp = useTranslations("dummy.po");
  const formatMoney = useFormatMoney();
  const asked = useSearchParams().get("filter");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>(FILTERS.find((f) => f === asked) ?? "all");
  const [sort, setSort] = useState<SortItem[]>([]);
  // Archived or restored on a vendor's page during this visit.
  const td = useTranslations("dummy");
  const router = useRouter();
  // The same "…" menu as the vendor's page and edit page.
  const archive = usePartyArchive({
    archiveLabel: tr("archive"),
    archiveBody: tf("archiveBody"),
    restoreLabel: tf("restore"),
  });
  const statuses = usePartyStatuses();
  const current = ROWS.map((row) => ({
    ...row,
    vendor: { ...row.vendor, status: statuses.get(row.vendor.code) ?? row.vendor.status },
  }));

  const money = (value: Decimal | string) => formatMoney(value.toString(), VENDOR.currency);
  const category = (v: VendorValues) => tf(`categories.${v.category}` as Parameters<typeof tf>[0]);
  const primary = (v: VendorValues) => v.contacts.find((c) => c.primary) ?? v.contacts[0];
  const status = (v: VendorValues) => (
    <Badge tone={v.status === "active" ? "success" : "neutral"} dot>
      {tr(`status.${v.status}`)}
    </Badge>
  );

  const rows = sortRows(
    current.filter(
      (row) =>
        inFilter(row, filter) &&
        matchesQuery(
          query,
          row.vendor.name,
          row.vendor.code,
          row.vendor.email,
          row.vendor.taxId,
          row.vendor.address.city,
          ...row.vendor.contacts.map((c) => c.name),
        ),
    ),
    sort,
  );

  const columns: Column<Row>[] = [
    {
      id: "name",
      header: t("cols.name"),
      frozen: true,
      sortable: true,
      cell: ({ vendor }) => (
        <>
          <span className="flex items-center gap-2">
            {vendor.logo ? (
              <VendorLogo src={vendor.logo} />
            ) : (
              <Initials name={vendor.name} tone="brand" className="size-5 text-[9px]" />
            )}
            <TextLink
              href={href(vendor)}
              className="block max-w-64 truncate font-medium text-zinc-900 dark:text-white"
            >
              {vendor.name}
            </TextLink>
          </span>
          <span className="mt-1 flex flex-col items-start gap-1 text-zinc-500 lg:hidden dark:text-zinc-400">
            <span>
              {vendor.code} · {vendor.address.city}
            </span>
            <span>{category(vendor)}</span>
            {status(vendor)}
          </span>
        </>
      ),
    },
    {
      id: "code",
      header: t("cols.code"),
      sortable: true,
      hideBelow: "lg",
      cell: ({ vendor }) => <span className="font-mono text-xs">{vendor.code}</span>,
    },
    {
      id: "status",
      header: t("cols.status"),
      hideBelow: "lg",
      cell: ({ vendor }) => status(vendor),
    },
    {
      id: "category",
      header: t("cols.category"),
      hideBelow: "lg",
      cell: ({ vendor }) => category(vendor),
    },
    {
      id: "city",
      header: t("cols.city"),
      hideBelow: "lg",
      cell: ({ vendor }) => vendor.address.city,
    },
    {
      id: "contact",
      header: t("cols.contact"),
      hideBelow: "xl",
      cell: ({ vendor }) => primary(vendor)?.name ?? "—",
    },
    { id: "phone", header: t("cols.phone"), hideBelow: "xl", cell: (row) => row.vendor.phone },
    { id: "email", header: t("cols.email"), hideBelow: "xl", cell: (row) => row.vendor.email },
    {
      id: "taxId",
      header: t("cols.taxId"),
      hideBelow: "xl",
      cell: ({ vendor }) => <span className="font-mono text-xs">{vendor.taxId}</span>,
    },
    {
      id: "terms",
      header: t("cols.terms"),
      align: "right",
      hideBelow: "xl",
      sortable: true,
      cell: ({ vendor }) => tr("termsDays", { days: vendor.paymentTermsDays }),
    },
    {
      id: "limit",
      header: t("cols.creditLimit"),
      align: "right",
      hideBelow: "xl",
      cell: ({ vendor }) => (vendor.creditLimit ? money(vendor.creditLimit) : "—"),
    },
    {
      id: "outstanding",
      header: t("cols.outstanding"),
      align: "right",
      sortable: true,
      cell: (row) => (
        <span className="font-medium text-zinc-900 dark:text-white">{money(row.outstanding)}</span>
      ),
    },
    {
      id: "overdue",
      header: t("cols.overdue"),
      align: "right",
      hideBelow: "md",
      sortable: true,
      cell: (row) => (
        <span
          className={
            row.overdue.greaterThan(0) ? "text-danger-700 dark:text-danger-400" : undefined
          }
        >
          {money(row.overdue)}
        </span>
      ),
    },
    {
      id: "menu",
      header: td("purchaseForm.actions"),
      srOnly: true,
      narrow: true,
      cell: ({ vendor }) => (
        <RowMenu
          label={td("purchaseForm.actions")}
          items={[
            {
              label: td("purchaseForm.view"),
              icon: EyeIcon,
              onClick: () => router.push(vendorHref()),
              // Only the vendor with documents has a page to view.
              hidden: vendor.code !== VENDOR.code,
            },
            {
              label: td("po.actions.edit"),
              icon: PencilSquareIcon,
              onClick: () => router.push(`${LIST}/${encodeURIComponent(vendor.code)}/edit`),
            },
            ...archive.menuFor(vendor),
          ]}
        />
      ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        icon={BuildingStorefrontIcon}
        title={t("title")}
        badge={<Badge>{tp("sampleData")}</Badge>}
        crumbs={[{ label: tp("crumb"), href: PATH }, { label: tr("crumb") }]}
        actions={
          <TextLink href={`${LIST}/new`} variant="primary">
            <PlusIcon aria-hidden="true" className="size-4" />
            {t("new")}
          </TextLink>
        }
      />
      <Section>
        <DataTable
          list={staticList(rows)}
          columns={columns}
          rowKey={(row) => row.vendor.code}
          empty={<EmptyState icon={ListBulletIcon} title={t("empty")} />}
          filtered={query.trim() !== "" || filter !== "all"}
          isSearchable
          searchValue={query}
          onSearchChange={setQuery}
          searchPlaceholder={t("search")}
          filters={
            <SegmentedControl
              label={t("filter")}
              size="sm"
              value={filter}
              onChange={setFilter}
              options={FILTERS.map((value) => ({
                value,
                label: `${t(`filters.${value}`)} · ${current.filter((row) => inFilter(row, value)).length}`,
              }))}
            />
          }
          sort={sort}
          onSortChange={setSort}
        />
      </Section>
      {archive.dialog}
    </PageContainer>
  );
}
