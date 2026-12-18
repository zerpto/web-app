"use client";

// The sales lists: orders, deliveries, invoices and customer payments. One component, with the
// columns, filters and search of each kind.

import { ListBulletIcon, PlusIcon } from "@heroicons/react/20/solid";
import { ProgressBar } from "@zerpto/ui";
import type Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { type Column, DataTable, type SortItem } from "@/components/ui/data-table";
import { Section } from "@/components/ui/detail";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextLink } from "@/components/ui/text-link";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { PATH } from "../dummy-data";
import { matchesQuery, staticList } from "../line-table";
import {
  CURRENCY,
  CUSTOMER_BY_CODE,
  KIND_SEGMENT,
  RECEIVING_ACCOUNTS,
  SALES_BY_ID,
  SALES_DOCS,
  SALES_HOME,
  type SalesDoc,
  type SalesKind,
  customerHref,
  docsOfStage,
  listHref,
  openOn,
  orderProgress,
  paidOn,
  statusOf,
  subtotalOf,
  taxOf,
  totalOf,
} from "./sales-data";
import { SALES_ICON, SalesLink, SalesStatusBadge } from "./sales-flow";
import { SalesNav } from "./sales-nav";

const FILTERS = {
  order: ["all", "draft", "toDeliver", "toInvoice", "toCollect", "done"],
  delivery: ["all", "toInvoice", "invoiced"],
  invoice: ["all", "open", "overdue", "paid"],
  payment: ["all", "bankTransfer", "cash", "giro"],
} as const;
type Filter = (typeof FILTERS)[SalesKind][number];

function inFilter(doc: SalesDoc, filter: Filter) {
  if (filter === "all") return true;
  if (doc.stage === "payment") return doc.method === filter;
  const { key } = statusOf(doc);
  switch (filter) {
    case "draft":
      return key === "draft";
    case "toDeliver":
      return key === "confirmed" || key === "partlyDelivered";
    case "toInvoice":
      return doc.stage === "order" ? key === "delivered" : key === "toInvoice";
    case "toCollect":
      return key === "invoiced";
    case "done":
      return key === "completed";
    case "open":
      return key === "unpaid" || key === "partlyPaid";
    default:
      return key === filter;
  }
}

const customerName = (doc: SalesDoc) => CUSTOMER_BY_CODE.get(doc.customer)?.name ?? doc.customer;
const unitsOf = (doc: SalesDoc) => doc.lines.reduce((n, l) => n + Number(l.qty), 0);
const invoiceOf = (delivery: SalesDoc) =>
  SALES_DOCS.find((d) => d.stage === "invoice" && d.from.includes(delivery.id));

/** How two documents compare, by sortable column. */
const COMPARE: Record<string, (a: SalesDoc, b: SalesDoc) => number> = {
  number: (a, b) => a.id.localeCompare(b.id),
  customer: (a, b) => customerName(a).localeCompare(customerName(b)),
  date: (a, b) => a.date.localeCompare(b.date),
  due: (a, b) => (a.due ?? "").localeCompare(b.due ?? ""),
  lines: (a, b) => a.lines.length - b.lines.length,
  units: (a, b) => unitsOf(a) - unitsOf(b),
  subtotal: (a, b) => subtotalOf(a).comparedTo(subtotalOf(b)),
  total: (a, b) => totalOf(a).comparedTo(totalOf(b)),
  paid: (a, b) => paidOn(a).comparedTo(paidOn(b)),
  open: (a, b) => openOn(a).comparedTo(openOn(b)),
};

function sortDocs(docs: SalesDoc[], sort: SortItem[]) {
  return [...docs].sort((a, b) => {
    for (const { id, direction } of sort) {
      const result = COMPARE[id](a, b);
      if (result !== 0) return direction === "asc" ? result : -result;
    }
    return 0;
  });
}

/** `/dummy/order/sales`, `/dummy/fulfillment/deliveries`, `/dummy/invoicing/invoices` or `/dummy/payment/ar`: the sample documents of one kind. */
export function SalesList({ kind }: { kind: SalesKind }) {
  const t = useTranslations("dummy.sales.list");
  const ts = useTranslations("dummy.sales");
  const tp = useTranslations("dummy.po");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<SortItem[]>([]);

  const all = docsOfStage(kind);
  const segment = KIND_SEGMENT[kind];
  const money = (value: Decimal) => formatMoney(value.toString(), CURRENCY);
  const day = (value?: string) => (value ? formatDay(value) : "—");
  const text = (value?: string) => value ?? "—";
  const strong = (value: Decimal) => (
    <span className="font-medium text-zinc-900 dark:text-white">{money(value)}</span>
  );

  const rows = sortDocs(
    all.filter(
      (doc) =>
        inFilter(doc, filter) &&
        matchesQuery(
          query,
          doc.id,
          customerName(doc),
          doc.customerRef,
          doc.tracking,
          doc.taxInvoice,
          doc.reference,
          ...doc.from,
          ...doc.lines.flatMap((l) => [l.item, l.description]),
        ),
    ),
    sort,
  );

  const links = (ids: string[]) => {
    const docs = ids.flatMap((id) => SALES_BY_ID.get(id) ?? []);
    if (docs.length === 0) return "—";
    return (
      <span className="flex gap-2 font-mono">
        {docs.map((d) => (
          <SalesLink key={d.id} doc={d} />
        ))}
      </span>
    );
  };
  const bar = (value: number, label: string) => (
    <span className="flex w-28 items-center gap-2">
      <ProgressBar value={value} label={label} className="flex-1" />
      <span className="w-9 text-right">{Math.round(value * 100)}%</span>
    </span>
  );
  const danger = (doc: SalesDoc, value: React.ReactNode) => (
    <span
      className={
        statusOf(doc).key === "overdue" ? "text-danger-700 dark:text-danger-400" : undefined
      }
    >
      {value}
    </span>
  );

  const number: Column<SalesDoc> = {
    id: "number",
    header: t("number"),
    frozen: true,
    sortable: true,
    cell: (doc) => (
      <>
        <SalesLink doc={doc} className="font-mono font-medium" />
        <span className="mt-1 flex flex-col items-start gap-1 text-zinc-500 lg:hidden dark:text-zinc-400">
          <span>{customerName(doc)}</span>
          <span>{formatDay(doc.date)}</span>
          <SalesStatusBadge doc={doc} />
        </span>
      </>
    ),
  };
  const customer: Column<SalesDoc> = {
    id: "customer",
    header: t("customer"),
    hideBelow: "lg",
    sortable: true,
    cell: (doc) => (
      <TextLink href={customerHref(doc.customer)} className="block max-w-56 truncate">
        {customerName(doc)}
      </TextLink>
    ),
  };
  const date: Column<SalesDoc> = {
    id: "date",
    header: t(`date.${kind}`),
    hideBelow: "lg",
    sortable: true,
    cell: (doc) => formatDay(doc.date),
  };
  const status: Column<SalesDoc> = {
    id: "status",
    header: t("status"),
    hideBelow: "lg",
    cell: (doc) => <SalesStatusBadge doc={doc} />,
  };
  const lines: Column<SalesDoc> = {
    id: "lines",
    header: t("lines"),
    align: "right",
    hideBelow: "xl",
    sortable: true,
    cell: (doc) => doc.lines.length,
  };
  const subtotal: Column<SalesDoc> = {
    id: "subtotal",
    header: t("subtotal"),
    align: "right",
    hideBelow: "xl",
    sortable: true,
    cell: (doc) => money(subtotalOf(doc)),
  };
  const tax: Column<SalesDoc> = {
    id: "tax",
    header: t("tax"),
    align: "right",
    hideBelow: "xl",
    cell: (doc) => money(taxOf(doc)),
  };
  const total: Column<SalesDoc> = {
    id: "total",
    header: t("total", { currency: CURRENCY }),
    align: "right",
    sortable: true,
    cell: (doc) => strong(totalOf(doc)),
  };

  const byKind: Record<SalesKind, Column<SalesDoc>[]> = {
    order: [
      {
        id: "due",
        header: t("expected"),
        hideBelow: "lg",
        sortable: true,
        cell: (doc) => day(doc.due),
      },
      {
        id: "customerRef",
        header: t("customerRef"),
        hideBelow: "xl",
        cell: (doc) => text(doc.customerRef),
      },
      {
        id: "salesperson",
        header: t("salesperson"),
        hideBelow: "xl",
        cell: (doc) => text(doc.salesperson),
      },
      {
        id: "warehouse",
        header: t("warehouse"),
        hideBelow: "xl",
        cell: (doc) => text(doc.warehouse),
      },
      {
        id: "quotation",
        header: ts("stages.quotation"),
        hideBelow: "xl",
        cell: (doc) => links(doc.from),
      },
      status,
      lines,
      {
        id: "delivered",
        header: t("delivered"),
        hideBelow: "xl",
        cell: (doc) => bar(orderProgress(doc).delivered, t("delivered")),
      },
      {
        id: "invoiced",
        header: t("invoiced"),
        hideBelow: "xl",
        cell: (doc) => bar(orderProgress(doc).invoiced, t("invoiced")),
      },
      subtotal,
      tax,
      total,
      {
        id: "orderPaid",
        header: t("paid"),
        align: "right",
        hideBelow: "xl",
        cell: (doc) => money(orderProgress(doc).paid),
      },
      {
        id: "orderOpen",
        header: t("open", { currency: CURRENCY }),
        align: "right",
        hideBelow: "md",
        cell: (doc) => money(orderProgress(doc).open),
      },
    ],
    delivery: [
      {
        id: "order",
        header: ts("stages.order"),
        hideBelow: "md",
        cell: (doc) => links(doc.from),
      },
      {
        id: "warehouse",
        header: t("warehouse"),
        hideBelow: "lg",
        cell: (doc) => text(doc.warehouse),
      },
      { id: "courier", header: t("courier"), hideBelow: "xl", cell: (doc) => text(doc.courier) },
      {
        id: "tracking",
        header: t("tracking"),
        hideBelow: "xl",
        cell: (doc) => <span className="font-mono">{text(doc.tracking)}</span>,
      },
      {
        id: "recipient",
        header: t("recipient"),
        hideBelow: "xl",
        cell: (doc) => text(doc.recipient),
      },
      status,
      {
        id: "invoice",
        header: ts("stages.invoice"),
        hideBelow: "lg",
        cell: (doc) => links(invoiceOf(doc) ? [invoiceOf(doc)!.id] : []),
      },
      lines,
      {
        id: "units",
        header: t("units"),
        align: "right",
        hideBelow: "xl",
        sortable: true,
        cell: unitsOf,
      },
      total,
    ],
    invoice: [
      {
        id: "due",
        header: t("due"),
        hideBelow: "md",
        sortable: true,
        cell: (doc) => danger(doc, day(doc.due)),
      },
      {
        id: "order",
        header: ts("stages.order"),
        hideBelow: "xl",
        cell: (doc) => links([...new Set(doc.lines.flatMap((l) => l.order ?? []))]),
      },
      {
        id: "delivery",
        header: ts("stages.delivery"),
        hideBelow: "xl",
        cell: (doc) => links(doc.from),
      },
      {
        id: "taxInvoice",
        header: t("taxInvoice"),
        hideBelow: "xl",
        cell: (doc) => <span className="font-mono">{text(doc.taxInvoice)}</span>,
      },
      status,
      lines,
      subtotal,
      tax,
      total,
      {
        id: "paid",
        header: t("paid"),
        align: "right",
        hideBelow: "xl",
        sortable: true,
        cell: (doc) => money(paidOn(doc)),
      },
      {
        id: "open",
        header: t("open", { currency: CURRENCY }),
        align: "right",
        hideBelow: "sm",
        sortable: true,
        cell: (doc) => danger(doc, money(openOn(doc))),
      },
    ],
    payment: [
      {
        id: "invoice",
        header: ts("stages.invoice"),
        hideBelow: "md",
        cell: (doc) => links((doc.allocations ?? []).map((a) => a.invoice)),
      },
      {
        id: "method",
        header: t("method"),
        hideBelow: "lg",
        cell: (doc) => (doc.method ? ts(`methods.${doc.method}`) : "—"),
      },
      {
        id: "account",
        header: t("account"),
        hideBelow: "xl",
        cell: (doc) => text(RECEIVING_ACCOUNTS.find((a) => a.id === doc.account)?.label),
      },
      {
        id: "reference",
        header: t("reference"),
        hideBelow: "xl",
        cell: (doc) => <span className="font-mono">{text(doc.reference)}</span>,
      },
      status,
      total,
    ],
  };

  const Icon = SALES_ICON[kind];

  return (
    <PageContainer>
      <PageHeader
        icon={Icon}
        title={ts(`titles.${segment as "orders"}`)}
        badge={<Badge>{tp("sampleData")}</Badge>}
        crumbs={[
          { label: tp("crumb"), href: PATH },
          { label: ts("crumb"), href: SALES_HOME },
          { label: ts(`titles.${segment as "orders"}`) },
        ]}
        actions={
          <>
            <SalesNav current={segment as "orders"} />
            <TextLink href={`${listHref(kind)}/new`} variant="primary">
              <PlusIcon aria-hidden="true" className="size-4" />
              {t(`new.${kind}`)}
            </TextLink>
          </>
        }
      />
      <Section>
        <DataTable
          key={kind}
          list={staticList(rows)}
          columns={[number, customer, date, ...byKind[kind]]}
          rowKey={(doc) => doc.id}
          empty={<EmptyState icon={ListBulletIcon} title={t(`empty.${kind}`)} />}
          filtered={query.trim() !== "" || filter !== "all"}
          isSearchable
          searchValue={query}
          onSearchChange={setQuery}
          searchPlaceholder={t(`search.${kind}`)}
          filters={
            <SegmentedControl
              label={t("filter")}
              size="sm"
              value={filter}
              onChange={setFilter}
              options={(FILTERS[kind] as readonly Filter[]).map((value) => ({
                value,
                label: `${t(`filters.${value}`)} · ${all.filter((d) => inFilter(d, value)).length}`,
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
