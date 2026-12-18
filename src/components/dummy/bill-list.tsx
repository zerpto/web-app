"use client";

// `/dummy/invoicing/bills`: every sample bill.

import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { Column } from "@/components/ui/data-table";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { matchOf, MATCH_TONE } from "./bill-page";
import { DocLink, money0, paidOn } from "./doc-page";
import {
  BILL_DETAILS,
  BY_ID,
  type Doc,
  POSTED_DOCS,
  UNPOSTED_DOCS,
  VENDOR,
  isUnposted,
  BILL_PATH,
} from "./dummy-data";
import { STAGE_ICON } from "./flow-parts";
import { RecordList, VendorCell, vendorName } from "./record-list";

type Row = {
  doc: Doc;
  vendorInvoice: string;
  receipts: Doc[];
  total: Decimal;
  paid: Decimal;
  due: Decimal;
  match: ReturnType<typeof matchOf>["status"];
};

const ROWS: Row[] = [...POSTED_DOCS, ...UNPOSTED_DOCS]
  .filter((doc) => doc.stage === "bill")
  .map((doc) => {
    const total = money0(doc, "total");
    const paid = paidOn(doc);
    return {
      doc,
      vendorInvoice: BILL_DETAILS[doc.id].vendorInvoice,
      receipts: doc.from.map((id) => BY_ID.get(id)).filter((d): d is Doc => !!d),
      total,
      paid,
      due: total.minus(paid),
      match: matchOf(doc).status,
    };
  });

export function BillList() {
  const t = useTranslations("dummy.billList");
  const tb = useTranslations("dummy.bill");
  const td = useTranslations("dummy");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const money = (value: Decimal) => formatMoney(value.toString(), VENDOR.currency);

  const status = ({ doc }: Row) => (
    <Badge tone={doc.tone} dot>
      {td(`statuses.${doc.status}` as Parameters<typeof td>[0])}
    </Badge>
  );
  const dueDate = ({ doc }: Row) =>
    doc.second ? (
      <span
        className={doc.status === "overdue" ? "text-danger-700 dark:text-danger-400" : undefined}
      >
        {formatDay(doc.second)}
      </span>
    ) : (
      "—"
    );

  const columns: Column<Row>[] = [
    {
      id: "number",
      header: t("number"),
      frozen: true,
      sortable: true,
      cell: (row) => (
        <>
          <DocLink doc={row.doc} className="font-mono font-medium" />
          <span className="mt-1 flex flex-col items-start gap-1 text-zinc-500 lg:hidden dark:text-zinc-400">
            <span>{vendorName(row.doc)}</span>
            <span>{dueDate(row)}</span>
            {status(row)}
          </span>
        </>
      ),
    },
    {
      id: "vendorInvoice",
      header: tb("vendorInvoice"),
      hideBelow: "xl",
      cell: (row) => <span className="font-mono">{row.vendorInvoice}</span>,
    },
    {
      id: "vendor",
      header: td("poList.vendor"),
      hideBelow: "lg",
      cell: ({ doc }) => <VendorCell doc={doc} />,
    },
    {
      id: "date",
      header: tb("billDate"),
      hideBelow: "xl",
      sortable: true,
      cell: ({ doc }) => formatDay(doc.date),
    },
    { id: "dueDate", header: tb("dueDate"), hideBelow: "lg", sortable: true, cell: dueDate },
    {
      id: "receipts",
      header: t("receipts"),
      hideBelow: "xl",
      cell: ({ receipts }) =>
        receipts.length === 0 ? (
          "—"
        ) : (
          <span className="flex gap-2 font-mono">
            {receipts.map((gr) => (
              <DocLink key={gr.id} doc={gr} />
            ))}
          </span>
        ),
    },
    {
      id: "total",
      header: tb("total"),
      align: "right",
      hideBelow: "md",
      sortable: true,
      cell: ({ total }) => money(total),
    },
    {
      id: "paid",
      header: tb("paid"),
      align: "right",
      hideBelow: "xl",
      sortable: true,
      cell: ({ paid }) => money(paid),
    },
    {
      id: "due",
      header: tb("amountDue"),
      align: "right",
      sortable: true,
      cell: ({ due }) => (
        <span className="font-medium text-zinc-900 dark:text-white">{money(due)}</span>
      ),
    },
    {
      id: "match",
      header: tb("matchCol"),
      hideBelow: "xl",
      cell: ({ match }) =>
        match === "notApplicable" ? (
          "—"
        ) : (
          <Badge tone={MATCH_TONE[match]} dot>
            {tb(`matchStatus.${match}`)}
          </Badge>
        ),
    },
    { id: "status", header: td("poList.status"), hideBelow: "lg", cell: status },
  ];

  return (
    <RecordList<Row>
      icon={STAGE_ICON.bill}
      title={t("title")}
      newHref={`${BILL_PATH}/new`}
      newLabel={t("new")}
      rows={ROWS}
      columns={columns}
      sortBy={{
        number: (row) => row.doc.id,
        date: (row) => row.doc.date,
        dueDate: (row) => row.doc.second ?? "",
        total: (row) => row.total,
        paid: (row) => row.paid,
        due: (row) => row.due,
      }}
      search={(row) => [
        row.doc.id,
        row.vendorInvoice,
        vendorName(row.doc),
        ...row.doc.from,
        ...row.doc.lines.flatMap((line) => [line.item, line.description, line.po]),
      ]}
      searchPlaceholder={t("search")}
      filterLabel={t("filter")}
      filters={[
        { value: "all", label: t("filters.all"), test: () => true },
        { value: "draft", label: t("filters.draft"), test: (row) => row.doc.status === "draft" },
        {
          value: "pending",
          label: t("filters.pending"),
          test: (row) => row.doc.status === "pendingApproval",
        },
        {
          value: "open",
          label: t("filters.open"),
          test: (row) => !isUnposted(row.doc) && row.due.greaterThan(0),
        },
        {
          value: "overdue",
          label: t("filters.overdue"),
          test: (row) => row.doc.status === "overdue",
        },
        { value: "paid", label: t("filters.paid"), test: (row) => row.doc.status === "paid" },
      ]}
      empty={t("empty")}
    />
  );
}
