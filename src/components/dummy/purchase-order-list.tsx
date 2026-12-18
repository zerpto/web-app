"use client";

import { ListBulletIcon, PlusIcon } from "@heroicons/react/20/solid";
import { ProgressBar } from "@zerpto/ui";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { type Column, DataTable, type SortItem } from "@/components/ui/data-table";
import { Section } from "@/components/ui/detail";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextLink } from "@/components/ui/text-link";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { DocLink, PAYMENT_TONE, money0, orderProgress } from "./doc-page";
import {
  BY_ID,
  DOCS,
  type Doc,
  PATH,
  PO_DETAILS,
  type PurchaseOrderDetails,
  VENDOR,
  PO_PATH,
} from "./dummy-data";
import { STAGE_ICON } from "./flow-parts";
import { matchesQuery, staticList } from "./line-table";
import { vendorHref } from "./vendor-line";

type Row = ReturnType<typeof orderProgress> & {
  doc: Doc;
  details?: PurchaseOrderDetails;
};

const ROWS: Row[] = DOCS.filter((doc) => doc.stage === "purchaseOrder")
  .map((doc) => ({ doc, details: PO_DETAILS[doc.id], ...orderProgress(doc) }))
  // Newest first until a column is sorted.
  .sort((a, b) => b.doc.date.localeCompare(a.doc.date));

const FILTERS = ["all", "receiveGoods", "createBill", "recordPayment", "done"] as const;
type Filter = (typeof FILTERS)[number];

/** A draft has no next step and is not done, so it only shows under "All". */
const inFilter = (row: Row, filter: Filter) =>
  filter === "all" || (row.doc.status !== "draft" && (row.step ?? "done") === filter);

/** How two rows compare, by sortable column. */
const COMPARE: Record<string, (a: Row, b: Row) => number> = {
  number: (a, b) => a.doc.id.localeCompare(b.doc.id),
  ordered: (a, b) => a.doc.date.localeCompare(b.doc.date),
  expected: (a, b) => (a.doc.second ?? "").localeCompare(b.doc.second ?? ""),
  lines: (a, b) => a.doc.lines.length - b.doc.lines.length,
  nextDue: (a, b) => (a.nextBill?.second ?? "").localeCompare(b.nextBill?.second ?? ""),
  subtotal: (a, b) => money0(a.doc, "subtotal").comparedTo(money0(b.doc, "subtotal")),
  total: (a, b) => a.total.comparedTo(b.total),
  paid: (a, b) => a.paid.comparedTo(b.paid),
  open: (a, b) => a.open.comparedTo(b.open),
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

/** `/dummy/order/purchasing`: the sample purchase orders. */
export function PurchaseOrderList() {
  const t = useTranslations("dummy");
  const tl = useTranslations("dummy.poList");
  const tp = useTranslations("dummy.po");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<SortItem[]>([]);

  const money = (value: Row["total"]) => formatMoney(value.toString(), VENDOR.currency);
  const status = (row: Row) => (
    <Badge tone={row.doc.tone} dot>
      {t(`statuses.${row.doc.status}` as Parameters<typeof t>[0])}
    </Badge>
  );
  const expected = (row: Row) => (row.doc.second ? formatDay(row.doc.second) : "—");

  const rows = sortRows(
    ROWS.filter(
      (row) =>
        inFilter(row, filter) &&
        matchesQuery(
          query,
          row.doc.id,
          VENDOR.name,
          row.details?.shipTo.name,
          ...row.doc.lines.flatMap((line) => [line.item, line.description]),
        ),
    ),
    sort,
  );

  const bar = (value: number, label: string) => (
    <span className="flex w-28 items-center gap-2">
      <ProgressBar value={value} label={label} className="flex-1" />
      <span className="w-9 text-right">{Math.round(value * 100)}%</span>
    </span>
  );

  // Past `xl` there are more columns than fit: they scroll sideways under the frozen number.
  const columns: Column<Row>[] = [
    {
      id: "number",
      header: tl("number"),
      frozen: true,
      sortable: true,
      cell: (row) => (
        <>
          <DocLink doc={row.doc} className="font-mono font-medium" />
          <span className="mt-1 flex flex-col items-start gap-1 text-zinc-500 lg:hidden dark:text-zinc-400">
            <span>{VENDOR.name}</span>
            <span>
              {tl("expected")}: {expected(row)}
            </span>
            {status(row)}
          </span>
        </>
      ),
    },
    {
      id: "vendor",
      header: tl("vendor"),
      hideBelow: "lg",
      cell: () => (
        <TextLink href={vendorHref()} className="block max-w-56 truncate">
          {VENDOR.name}
        </TextLink>
      ),
    },
    {
      id: "quotation",
      header: tp("quotation"),
      hideBelow: "xl",
      cell: (row) => {
        const quotation = BY_ID.get(row.doc.from[0]);
        return quotation ? <DocLink doc={quotation} className="font-mono" /> : "—";
      },
    },
    {
      id: "ordered",
      header: tl("ordered"),
      hideBelow: "xl",
      sortable: true,
      cell: (row) => formatDay(row.doc.date),
    },
    {
      id: "expected",
      header: tl("expected"),
      hideBelow: "lg",
      sortable: true,
      cell: expected,
    },
    {
      id: "shipTo",
      header: tl("shipTo"),
      hideBelow: "xl",
      cell: (row) => row.details?.shipTo.name ?? "—",
    },
    {
      id: "paymentTerms",
      header: tp("paymentTerms"),
      hideBelow: "xl",
      cell: (row) => row.details?.paymentTerms ?? "—",
    },
    {
      id: "deliveryTerms",
      header: tp("deliveryTerms"),
      hideBelow: "xl",
      cell: (row) => row.details?.deliveryTerms ?? "—",
    },
    {
      id: "requestedBy",
      header: tp("requestedBy"),
      hideBelow: "xl",
      cell: (row) => row.details?.requestedBy.name ?? "—",
    },
    {
      id: "approvedBy",
      header: tp("approvedBy"),
      hideBelow: "xl",
      cell: (row) => row.details?.approvedBy?.name ?? "—",
    },
    { id: "status", header: tl("status"), hideBelow: "lg", cell: status },
    {
      id: "payment",
      header: tl("payment"),
      hideBelow: "lg",
      cell: (row) => (
        <Badge tone={PAYMENT_TONE[row.payment]} dot>
          {tp(`payment.${row.payment}`)}
        </Badge>
      ),
    },
    {
      id: "lines",
      header: tl("lines"),
      align: "right",
      hideBelow: "xl",
      sortable: true,
      cell: (row) => row.doc.lines.length,
    },
    {
      id: "received",
      header: tl("received"),
      hideBelow: "xl",
      cell: (row) => bar(row.progress.received, tl("received")),
    },
    {
      id: "billed",
      header: tp("billed"),
      hideBelow: "xl",
      cell: (row) => bar(row.progress.billed, tp("billed")),
    },
    {
      id: "nextDue",
      header: tl("nextDue"),
      hideBelow: "xl",
      sortable: true,
      cell: (row) =>
        row.nextBill?.second ? (
          <span className={row.overdue ? "text-danger-700 dark:text-danger-400" : undefined}>
            {formatDay(row.nextBill.second)}
          </span>
        ) : (
          "—"
        ),
    },
    {
      id: "subtotal",
      header: tp("subtotal"),
      align: "right",
      hideBelow: "xl",
      sortable: true,
      cell: (row) => money(money0(row.doc, "subtotal")),
    },
    {
      id: "tax",
      header: tp("tax"),
      align: "right",
      hideBelow: "xl",
      cell: (row) => money(money0(row.doc, "tax")),
    },
    {
      id: "total",
      header: tl("total", { currency: VENDOR.currency }),
      align: "right",
      sortable: true,
      cell: (row) => (
        <span className="font-medium text-zinc-900 dark:text-white">{money(row.total)}</span>
      ),
    },
    {
      id: "paid",
      header: tp("paid"),
      align: "right",
      hideBelow: "xl",
      sortable: true,
      cell: (row) => money(row.paid),
    },
    {
      id: "open",
      header: tl("open", { currency: VENDOR.currency }),
      align: "right",
      hideBelow: "md",
      sortable: true,
      cell: (row) => (
        <span className={row.overdue ? "text-danger-700 dark:text-danger-400" : undefined}>
          {money(row.open)}
        </span>
      ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        // The same icon as the order's own pages and its step on the flow bar.
        icon={STAGE_ICON.purchaseOrder}
        title={tl("title")}
        badge={<Badge>{tp("sampleData")}</Badge>}
        crumbs={[{ label: tp("crumb"), href: PATH }, { label: tl("title") }]}
        actions={
          <TextLink href={`${PO_PATH}/new`} variant="primary">
            <PlusIcon aria-hidden="true" className="size-4" />
            {tl("new")}
          </TextLink>
        }
      />
      <Section>
        <DataTable
          list={staticList(rows)}
          columns={columns}
          rowKey={(row) => row.doc.id}
          empty={<EmptyState icon={ListBulletIcon} title={tl("empty")} />}
          filtered={query.trim() !== "" || filter !== "all"}
          isSearchable
          searchValue={query}
          onSearchChange={setQuery}
          searchPlaceholder={tl("search")}
          filters={
            <SegmentedControl
              label={tl("filter")}
              size="sm"
              value={filter}
              onChange={setFilter}
              options={FILTERS.map((value) => ({
                value,
                label: `${tl(`filters.${value}`)} · ${ROWS.filter((row) => inFilter(row, value)).length}`,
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
