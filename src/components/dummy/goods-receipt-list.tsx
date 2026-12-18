"use client";

// `/dummy/fulfillment/receipts`: every sample goods receipt, of any order.

import { XMarkIcon } from "@heroicons/react/20/solid";
import Decimal from "decimal.js";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { Column } from "@/components/ui/data-table";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { DocLink, billingOf, ordersOf } from "./doc-page";
import {
  type Doc,
  GR_DETAILS,
  type GoodsReceiptDetails,
  GR_PATH,
  POSTED_DOCS,
  UNPOSTED_DOCS,
  VENDOR,
  newFromHref,
  BY_ID,
} from "./dummy-data";
import { STAGE_ICON } from "./flow-parts";
import { RecordList, VendorCell, vendorName } from "./record-list";

type Row = {
  doc: Doc;
  details: GoodsReceiptDetails;
  orders: Doc[];
  billing: ReturnType<typeof billingOf>["state"] | null;
  units: Decimal;
};

const ROWS: Row[] = [...POSTED_DOCS, ...UNPOSTED_DOCS]
  .filter((doc) => doc.stage === "goodsReceipt")
  .map((doc) => ({
    doc,
    details: GR_DETAILS[doc.id],
    orders: ordersOf(doc),
    billing: doc.status === "draft" ? null : billingOf(doc).state,
    units: doc.lines.reduce((sum, line) => sum.plus(line.qty ?? "0"), new Decimal(0)),
  }));

const BILLED_TONE = { billed: "success", partiallyBilled: "brand", notBilled: "neutral" } as const;

export function GoodsReceiptList({ order }: { order?: string }) {
  const t = useTranslations("dummy.grList");
  const tg = useTranslations("dummy.gr");
  const td = useTranslations("dummy");
  const format = useFormatter();
  const rows = order ? ROWS.filter((row) => row.doc.from.includes(order)) : ROWS;
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();

  const status = ({ doc }: Row) => (
    <Badge tone={doc.status === "draft" ? "neutral" : "success"} dot>
      {doc.status === "draft" ? td("statuses.draft") : tg("posted")}
    </Badge>
  );
  const billing = (row: Row) =>
    row.billing ? (
      <Badge tone={BILLED_TONE[row.billing]} dot>
        {tg(row.billing)}
      </Badge>
    ) : (
      "—"
    );

  const columns: Column<Row>[] = [
    {
      id: "number",
      header: tg("number"),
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
      header: tg("receivedOn"),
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
    {
      id: "orders",
      header: t("orders"),
      hideBelow: "lg",
      cell: ({ orders }) => (
        <span className="flex gap-2 font-mono">
          {orders.map((po) => (
            <DocLink key={po.id} doc={po} />
          ))}
        </span>
      ),
    },
    {
      id: "warehouse",
      header: tg("warehouse"),
      hideBelow: "xl",
      cell: ({ details }) => details.warehouse,
    },
    {
      id: "receivedBy",
      header: tg("receivedBy"),
      hideBelow: "xl",
      cell: ({ details }) => details.receivedBy.name,
    },
    {
      id: "deliveryNote",
      header: t("deliveryNoteNo"),
      hideBelow: "xl",
      cell: ({ details }) => <span className="font-mono">{details.deliveryNote || "—"}</span>,
    },
    {
      id: "quantity",
      header: tg("quantity"),
      align: "right",
      hideBelow: "md",
      sortable: true,
      cell: ({ units }) => format.number(units.toNumber()),
    },
    {
      id: "value",
      header: tg("value", { currency: VENDOR.currency }),
      align: "right",
      sortable: true,
      cell: ({ doc }) => (
        <span className="font-medium text-zinc-900 dark:text-white">
          {formatMoney(doc.amount, VENDOR.currency)}
        </span>
      ),
    },
    { id: "billing", header: t("billing"), hideBelow: "md", cell: billing },
    { id: "status", header: td("poList.status"), hideBelow: "lg", cell: status },
  ];

  return (
    <RecordList<Row>
      icon={STAGE_ICON.goodsReceipt}
      title={t("title")}
      newHref={
        order && BY_ID.get(order)?.stage === "purchaseOrder"
          ? newFromHref("goodsReceipt", order)
          : `${GR_PATH}/new`
      }
      newLabel={t("new")}
      rows={rows}
      chips={
        order && (
          <Link
            href={GR_PATH}
            aria-label={t("removeOrderFilter", { order })}
            className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 py-1 pr-1.5 pl-3 text-sm font-medium text-zinc-800 hover:bg-zinc-200 dark:bg-white/10 dark:text-zinc-100 dark:hover:bg-white/20"
          >
            <span>{t("orderFilter", { order })}</span>
            <XMarkIcon aria-hidden="true" className="size-4" />
          </Link>
        )
      }
      columns={columns}
      sortBy={{
        number: (row) => row.doc.id,
        date: (row) => row.doc.date,
        quantity: (row) => row.units,
        value: (row) => new Decimal(row.doc.amount),
      }}
      search={(row) => [
        row.doc.id,
        vendorName(row.doc),
        row.details.deliveryNote,
        ...row.doc.from,
        ...row.doc.lines.flatMap((line) => [line.item, line.description]),
      ]}
      searchPlaceholder={t("search")}
      filterLabel={t("filter")}
      filters={[
        { value: "all", label: t("filters.all"), test: () => true },
        { value: "draft", label: t("filters.draft"), test: (row) => row.doc.status === "draft" },
        {
          value: "toBill",
          label: t("filters.toBill"),
          test: (row) => !!row.billing && row.billing !== "billed",
        },
        { value: "billed", label: t("filters.billed"), test: (row) => row.billing === "billed" },
      ]}
      empty={t("empty")}
    />
  );
}
