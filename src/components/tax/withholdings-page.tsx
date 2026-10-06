"use client";

import { PlusIcon, ReceiptPercentIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { PartyName, useBill } from "@/components/finance/lookups";
import { PartyField } from "@/components/finance/party-field";
import { Button } from "@/components/ui/button";
import { type Column, DataTable } from "@/components/ui/data-table";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { TextField } from "@/components/ui/text-field";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { taxLabel, useTaxRates } from "@/lib/finance";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import type { components } from "@/lib/api/schema";
import { WithholdingDialog } from "./withholding-dialog";

type Withholding = components["schemas"]["TaxWithholding"];

function BillLink({ id }: { id: string }) {
  const bill = useBill(id);
  return (
    <Link
      href={`/purchases/bills/${encodeURIComponent(id)}`}
      className="text-zinc-900 hover:text-brand-700 hover:underline dark:text-white dark:hover:text-brand-400"
    >
      {bill.data?.number ?? "…"}
    </Link>
  );
}

/** /v1/tax/withholdings: PPh 23 withheld from vendor bills. */
export function WithholdingsPage() {
  const t = useTranslations("withholdings");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const { byId: taxRates } = useTaxRates();
  const [vendor, setVendor] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [creating, setCreating] = useState(false);

  const list = useCursorList("/v1/tax/withholdings", {
    filters: { ...(vendor && { vendor_id: vendor }), ...(from && { date_from: from }), ...(to && { date_to: to }) },
  });

  const columns: Column<Withholding>[] = [
    {
      id: "date",
      header: t("date"),
      cell: (row) => (
        <div>
          <p className="font-medium text-zinc-900 dark:text-white">{formatDay(row.withholding_date)}</p>
          {row.certificate_number && <p className="text-xs text-zinc-500 tabular-nums dark:text-zinc-400">{row.certificate_number}</p>}
        </div>
      ),
    },
    {
      id: "vendor",
      header: t("vendor"),
      cell: (row) => (
        <div className="min-w-0">
          <p className="text-zinc-900 dark:text-white">
            <PartyName kind="ap" id={row.vendor_id} />
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            <BillLink id={row.ap_invoice_id} />
          </p>
        </div>
      ),
    },
    {
      id: "rate",
      header: t("rate"),
      hideBelow: "lg",
      cell: (row) => {
        const rate = taxRates.get(row.tax_rate_id);
        return <span className="text-zinc-600 dark:text-zinc-300">{rate ? taxLabel(rate) : "—"}</span>;
      },
    },
    {
      id: "base",
      header: t("base"),
      align: "right",
      hideBelow: "md",
      cell: (row) => formatMoney(row.base_amount, row.currency),
    },
    {
      id: "amount",
      header: t("amount"),
      align: "right",
      cell: (row) => <span className="font-medium text-zinc-900 dark:text-white">{formatMoney(row.amount, row.currency)}</span>,
    },
    {
      id: "journal",
      header: t("journal"),
      srOnly: true,
      align: "right",
      hideBelow: "sm",
      cell: (row) =>
        row.journal_entry_id && (
          <Link
            href={`/accounting/journal/${encodeURIComponent(row.journal_entry_id)}`}
            className="text-sm font-medium text-brand-700 hover:underline dark:text-brand-400"
          >
            {t("viewJournal")}
          </Link>
        ),
    },
  ];

  const createButton = (
    <Button onClick={() => setCreating(true)}>
      <PlusIcon aria-hidden="true" className="size-5" />
      {t("create")}
    </Button>
  );

  return (
    <PageContainer wide>
      <PageHeader title={t("title")} description={t("description")} actions={createButton} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <PartyField kind="ap" value={vendor} onChange={setVendor} label={t("vendor")} anyLabel={t("anyVendor")} />
        <TextField label={t("dateFrom")} type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        <TextField label={t("dateTo")} type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
      </div>
      <DataTable
        list={list}
        columns={columns}
        rowKey={(row) => row.id}
        filtered={Boolean(vendor || from || to)}
        empty={<EmptyState icon={ReceiptPercentIcon} title={t("empty")} description={t("emptyBody")} action={createButton} />}
      />
      {creating && <WithholdingDialog onClose={() => setCreating(false)} />}
    </PageContainer>
  );
}
