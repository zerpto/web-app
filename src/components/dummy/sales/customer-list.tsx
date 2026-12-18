"use client";

import { ListBulletIcon, PlusIcon } from "@heroicons/react/20/solid";
import { UserGroupIcon } from "@heroicons/react/24/outline";
import type Decimal from "decimal.js";
import { EyeIcon, PencilSquareIcon } from "@heroicons/react/16/solid";
import { RowMenu } from "@zerpto/ui";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { type Column, DataTable, type SortItem } from "@/components/ui/data-table";
import { Section } from "@/components/ui/detail";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextLink } from "@/components/ui/text-link";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { CUSTOMERS_PATH, PATH } from "../dummy-data";
import { matchesQuery, staticList } from "../line-table";
import { customerFigures } from "./customer-figures";
import { CURRENCY, CUSTOMERS, type Customer, SALES_HOME, customerHref } from "./sales-data";
import { usePartyStatuses } from "../party-status-store";
import { usePartyArchive } from "../party-archive";
import { SalesNav } from "./sales-nav";

type Row = ReturnType<typeof customerFigures> & { customer: Customer };

const ROWS: Row[] = CUSTOMERS.map((customer) => ({ customer, ...customerFigures(customer) }));

const FILTERS = ["all", "active", "overdue", "archived"] as const;
type Filter = (typeof FILTERS)[number];

const inFilter = (row: Row, filter: Filter) =>
  filter === "all" ||
  (filter === "overdue" ? row.overdue.greaterThan(0) : row.customer.status === filter);

const COMPARE: Record<string, (a: Row, b: Row) => number> = {
  name: (a, b) => a.customer.name.localeCompare(b.customer.name),
  code: (a, b) => a.customer.code.localeCompare(b.customer.code),
  since: (a, b) => a.customer.since.localeCompare(b.customer.since),
  terms: (a, b) => a.customer.paymentTermsDays - b.customer.paymentTermsDays,
  limit: (a, b) => Number(a.customer.creditLimit) - Number(b.customer.creditLimit),
  lastOrder: (a, b) => (a.lastOrder ?? "").localeCompare(b.lastOrder ?? ""),
  ordered: (a, b) => a.ordered.comparedTo(b.ordered),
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

/** `/dummy/partner/customers`: the sample customers. */
export function CustomerList() {
  const t = useTranslations("dummy.sales.customer");
  const ts = useTranslations("dummy.sales");
  const tp = useTranslations("dummy.po");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<SortItem[]>([]);
  // Archived or restored on a customer's page during this visit.
  const td = useTranslations("dummy");
  const router = useRouter();
  // The same "…" menu as the customer's page and edit page.
  const archive = usePartyArchive({
    archiveLabel: t("archive"),
    archiveBody: t("form.archiveBody"),
    restoreLabel: t("form.restore"),
  });
  const statuses = usePartyStatuses();
  const current = ROWS.map((row) => ({
    ...row,
    customer: { ...row.customer, status: statuses.get(row.customer.code) ?? row.customer.status },
  }));

  const money = (value: Decimal | string) => formatMoney(value.toString(), CURRENCY);
  const primary = (c: Customer) => c.contacts.find((p) => p.primary) ?? c.contacts[0];
  const status = (c: Customer) => (
    <Badge tone={c.status === "active" ? "success" : "neutral"} dot>
      {t(`status.${c.status}`)}
    </Badge>
  );

  const rows = sortRows(
    current.filter(
      (row) =>
        inFilter(row, filter) &&
        matchesQuery(
          query,
          row.customer.name,
          row.customer.code,
          row.customer.email,
          row.customer.taxId,
          row.customer.address.city,
          ...row.customer.contacts.map((p) => p.name),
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
      cell: ({ customer }) => (
        <>
          <TextLink
            href={customerHref(customer.code)}
            className="block max-w-64 truncate font-medium text-zinc-900 dark:text-white"
          >
            {customer.name}
          </TextLink>
          <span className="mt-1 flex flex-col items-start gap-1 text-zinc-500 lg:hidden dark:text-zinc-400">
            <span>
              {customer.code} · {customer.address.city}
            </span>
            <span>{customer.salesperson}</span>
            {status(customer)}
          </span>
        </>
      ),
    },
    {
      id: "code",
      header: t("cols.code"),
      sortable: true,
      hideBelow: "lg",
      cell: ({ customer }) => <span className="font-mono text-xs">{customer.code}</span>,
    },
    {
      id: "status",
      header: t("cols.status"),
      hideBelow: "lg",
      cell: ({ customer }) => status(customer),
    },
    {
      id: "category",
      header: t("cols.category"),
      hideBelow: "lg",
      cell: ({ customer }) => t(`categories.${customer.category}` as Parameters<typeof t>[0]),
    },
    {
      id: "city",
      header: t("cols.city"),
      hideBelow: "lg",
      cell: ({ customer }) => customer.address.city,
    },
    {
      id: "salesperson",
      header: t("cols.salesperson"),
      hideBelow: "lg",
      cell: ({ customer }) => customer.salesperson,
    },
    {
      id: "contact",
      header: t("cols.contact"),
      hideBelow: "xl",
      cell: ({ customer }) => primary(customer)?.name ?? "—",
    },
    { id: "phone", header: t("cols.phone"), hideBelow: "xl", cell: (row) => row.customer.phone },
    { id: "email", header: t("cols.email"), hideBelow: "xl", cell: (row) => row.customer.email },
    {
      id: "taxId",
      header: t("cols.taxId"),
      hideBelow: "xl",
      cell: ({ customer }) => <span className="font-mono text-xs">{customer.taxId}</span>,
    },
    {
      id: "vat",
      header: t("cols.vat"),
      hideBelow: "xl",
      cell: ({ customer }) => (customer.vatRegistered ? t("yes") : t("no")),
    },
    {
      id: "terms",
      header: t("cols.terms"),
      align: "right",
      hideBelow: "xl",
      sortable: true,
      cell: ({ customer }) => t("days", { days: customer.paymentTermsDays }),
    },
    {
      id: "limit",
      header: t("cols.creditLimit"),
      align: "right",
      hideBelow: "xl",
      sortable: true,
      cell: ({ customer }) => money(customer.creditLimit),
    },
    {
      id: "openOrders",
      header: t("cols.openOrders"),
      align: "right",
      hideBelow: "xl",
      cell: (row) => row.openOrders.length,
    },
    {
      id: "lastOrder",
      header: t("cols.lastOrder"),
      hideBelow: "xl",
      sortable: true,
      cell: (row) => (row.lastOrder ? formatDay(row.lastOrder) : "—"),
    },
    {
      id: "since",
      header: t("cols.since"),
      hideBelow: "xl",
      sortable: true,
      cell: ({ customer }) => formatDay(customer.since),
    },
    {
      id: "ordered",
      header: t("cols.ordered"),
      align: "right",
      hideBelow: "xl",
      sortable: true,
      cell: (row) => money(row.ordered),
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
      cell: ({ customer }) => (
        <RowMenu
          label={td("purchaseForm.actions")}
          items={[
            {
              label: td("purchaseForm.view"),
              icon: EyeIcon,
              onClick: () => router.push(customerHref(customer.code)),
            },
            {
              label: td("po.actions.edit"),
              icon: PencilSquareIcon,
              onClick: () => router.push(`${customerHref(customer.code)}/edit`),
            },
            ...archive.menuFor(customer),
          ]}
        />
      ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        icon={UserGroupIcon}
        title={ts("titles.customers")}
        badge={<Badge>{tp("sampleData")}</Badge>}
        crumbs={[
          { label: tp("crumb"), href: PATH },
          { label: ts("crumb"), href: SALES_HOME },
          { label: ts("titles.customers") },
        ]}
        actions={
          <>
            <SalesNav current="customers" />
            <TextLink href={`${CUSTOMERS_PATH}/new`} variant="primary">
              <PlusIcon aria-hidden="true" className="size-4" />
              {t("new")}
            </TextLink>
          </>
        }
      />
      <Section>
        <DataTable
          list={staticList(rows)}
          columns={columns}
          rowKey={(row) => row.customer.code}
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
