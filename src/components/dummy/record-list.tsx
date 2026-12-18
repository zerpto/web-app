"use client";

// The list page the receipts, bills and payments share: search, filter tabs, sort, and a row menu.

import { ListBulletIcon, PencilSquareIcon, PlusIcon, EyeIcon } from "@heroicons/react/20/solid";
import { RowMenu } from "@zerpto/ui";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { type Column, DataTable, type SortItem } from "@/components/ui/data-table";
import { Section } from "@/components/ui/detail";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextLink } from "@/components/ui/text-link";
import { type Doc, PATH, VENDORS_PATH, docHref } from "./dummy-data";
import { matchesQuery, staticList } from "./line-table";
import { vendorOf } from "./purchase-form-data";
import { VENDOR_BY_CODE } from "./vendor-records-data";

export const vendorName = (doc: Doc) => VENDOR_BY_CODE.get(vendorOf(doc))?.name ?? vendorOf(doc);

export function VendorCell({ doc }: { doc: Doc }) {
  return (
    <TextLink
      href={`${VENDORS_PATH}/${encodeURIComponent(vendorOf(doc))}`}
      className="block max-w-56 truncate"
    >
      {vendorName(doc)}
    </TextLink>
  );
}

type SortValue = string | number | Decimal;

const compare = (a: SortValue, b: SortValue) =>
  a instanceof Decimal
    ? a.comparedTo(b)
    : typeof a === "number"
      ? a - (b as number)
      : a.localeCompare(b as string);

export type ListFilter<T> = { value: string; label: string; test: (row: T) => boolean };

export function RecordList<T extends { doc: Doc }>({
  icon,
  title,
  newHref,
  newLabel,
  rows: all,
  columns,
  sortBy,
  search,
  searchPlaceholder,
  filterLabel,
  filters,
  empty,
  chips,
}: {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  title: string;
  newHref: string;
  newLabel: string;
  rows: T[];
  columns: Column<T>[];
  /** The value a sortable column sorts by. */
  sortBy: Record<string, (row: T) => SortValue>;
  /** The texts the search looks through. */
  search: (row: T) => (string | undefined)[];
  searchPlaceholder: string;
  filterLabel: string;
  filters: ListFilter<T>[];
  empty: string;
  /** Removable filter chips shown above the table, e.g. a filter set from the URL. */
  chips?: React.ReactNode;
}) {
  const t = useTranslations("dummy");
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState(filters[0].value);
  const [sort, setSort] = useState<SortItem[]>([]);

  const test = filters.find((f) => f.value === filter)!.test;
  const rows = all
    .filter((row) => test(row) && matchesQuery(query, ...search(row)))
    .sort((a, b) => {
      for (const { id, direction } of sort) {
        const result = compare(sortBy[id](a), sortBy[id](b));
        if (result !== 0) return direction === "asc" ? result : -result;
      }
      // Newest first until a column is sorted.
      return b.doc.date.localeCompare(a.doc.date) || b.doc.id.localeCompare(a.doc.id);
    });

  const menu: Column<T> = {
    id: "menu",
    header: t("purchaseForm.actions"),
    srOnly: true,
    narrow: true,
    cell: ({ doc }) => {
      const href = docHref(doc)!;
      return (
        <RowMenu
          label={t("purchaseForm.actions")}
          items={[
            { label: t("purchaseForm.view"), icon: EyeIcon, onClick: () => router.push(href) },
            {
              label: t("po.actions.edit"),
              icon: PencilSquareIcon,
              onClick: () => router.push(`${href}/edit`),
              hidden: doc.status !== "draft",
            },
          ]}
        />
      );
    },
  };

  return (
    <PageContainer>
      <PageHeader
        icon={icon}
        title={title}
        badge={<Badge>{t("po.sampleData")}</Badge>}
        crumbs={[{ label: t("po.crumb"), href: PATH }, { label: title }]}
        actions={
          <TextLink href={newHref} variant="primary">
            <PlusIcon aria-hidden="true" className="size-4" />
            {newLabel}
          </TextLink>
        }
      />
      <Section>
        {chips ? <div className="mb-3 flex flex-wrap items-center gap-2">{chips}</div> : null}
        <DataTable
          list={staticList(rows)}
          columns={[...columns, menu]}
          rowKey={(row) => row.doc.id}
          empty={<EmptyState icon={ListBulletIcon} title={empty} />}
          filtered={query.trim() !== "" || filter !== filters[0].value}
          isSearchable
          searchValue={query}
          onSearchChange={setQuery}
          searchPlaceholder={searchPlaceholder}
          filters={
            <SegmentedControl
              label={filterLabel}
              size="sm"
              value={filter}
              onChange={setFilter}
              options={filters.map((f) => ({
                value: f.value,
                label: `${f.label} · ${all.filter(f.test).length}`,
              }))}
            />
          }
          sort={sort}
          onSortChange={setSort}
        />
      </Section>
    </PageContainer>
  );
}
