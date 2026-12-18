"use client";

// `/dummy/payment/ap`: every sample vendor payment.

import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { Column } from "@/components/ui/data-table";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { DocLink } from "./doc-page";
import {
  BY_ID,
  type Doc,
  PAYMENT_DETAILS,
  type PaymentDetails,
  POSTED_DOCS,
  UNPOSTED_DOCS,
  VENDOR,
  isUnposted,
  PAYMENT_PATH,
} from "./dummy-data";
import { STAGE_ICON } from "./flow-parts";
import { RecordList, VendorCell, vendorName } from "./record-list";

type Row = {
  doc: Doc;
  details: PaymentDetails;
  method: string;
  bills: Doc[];
  unallocated: Decimal;
};

const ROWS: Row[] = [...POSTED_DOCS, ...UNPOSTED_DOCS]
  .filter((doc) => doc.stage === "payment")
  .map((doc) => ({
    doc,
    details: PAYMENT_DETAILS[doc.id],
    method: doc.facts.find((fact) => fact.key === "method")?.text ?? "—",
    bills: doc.from.map((id) => BY_ID.get(id)).filter((d): d is Doc => !!d),
    unallocated: doc.lines.reduce((left, line) => left.minus(line.amount), new Decimal(doc.amount)),
  }));

export function PaymentList() {
  const t = useTranslations("dummy.paymentList");
  const tp = useTranslations("dummy.payment");
  const td = useTranslations("dummy");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const money = (value: Decimal | string) => formatMoney(value.toString(), VENDOR.currency);

  const status = ({ doc }: Row) => (
    <Badge tone={doc.tone} dot>
      {td(`statuses.${doc.status}` as Parameters<typeof td>[0])}
    </Badge>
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
            <span>{formatDay(row.doc.date)}</span>
            {status(row)}
          </span>
        </>
      ),
    },
    {
      id: "date",
      header: tp("paymentDate"),
      hideBelow: "lg",
      sortable: true,
      cell: ({ doc }) => formatDay(doc.date),
    },
    {
      id: "vendor",
      header: td("poList.vendor"),
      hideBelow: "lg",
      cell: ({ doc }) => <VendorCell doc={doc} />,
    },
    { id: "method", header: tp("method"), hideBelow: "xl", cell: ({ method }) => method },
    {
      id: "paidFrom",
      header: tp("paidFrom"),
      hideBelow: "xl",
      cell: ({ details }) => `${details.fromAccount.bank} ${details.fromAccount.name}`,
    },
    {
      id: "bills",
      header: t("bills"),
      hideBelow: "md",
      cell: ({ bills }) => (
        <span className="flex gap-2 font-mono">
          {bills.map((bill) => (
            <DocLink key={bill.id} doc={bill} />
          ))}
        </span>
      ),
    },
    {
      id: "reference",
      header: tp("reference"),
      hideBelow: "xl",
      cell: ({ details }) => <span className="font-mono">{details.reference || "—"}</span>,
    },
    {
      id: "amount",
      header: tp("amountPaid"),
      align: "right",
      sortable: true,
      cell: ({ doc }) => (
        <span className="font-medium text-zinc-900 dark:text-white">{money(doc.amount)}</span>
      ),
    },
    {
      id: "unallocated",
      header: tp("unapplied"),
      align: "right",
      hideBelow: "xl",
      cell: ({ unallocated }) => (unallocated.isZero() ? "—" : money(unallocated)),
    },
    { id: "status", header: td("poList.status"), hideBelow: "lg", cell: status },
  ];

  return (
    <RecordList<Row>
      icon={STAGE_ICON.payment}
      title={t("title")}
      newHref={`${PAYMENT_PATH}/new`}
      newLabel={t("new")}
      rows={ROWS}
      columns={columns}
      sortBy={{
        number: (row) => row.doc.id,
        date: (row) => row.doc.date,
        amount: (row) => new Decimal(row.doc.amount),
      }}
      search={(row) => [
        row.doc.id,
        vendorName(row.doc),
        row.details.reference,
        row.method,
        ...row.doc.from,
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
        { value: "posted", label: t("filters.posted"), test: (row) => !isUnposted(row.doc) },
      ]}
      empty={t("empty")}
    />
  );
}
