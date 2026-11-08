"use client";

import type { TaxWithholding } from "@zerpto/sdk";
import { PlusIcon, ReceiptPercentIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PartyName, useBill } from "@/components/finance/lookups";
import { PartyField } from "@/components/finance/party-field";
import { TextLink } from "@/components/ui/text-link";
import { Button } from "@/components/ui/button";
import { Can } from "@/components/ui/can";
import { type Column, DataTable } from "@/components/ui/data-table";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { TextField } from "@/components/ui/text-field";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { taxLabel, useTaxRates } from "@/lib/finance";
import { useFormatDay, useFormatMoney, toDate } from "@/lib/format";
import { useUrlParam } from "@/lib/use-url-state";
import { WithholdingDialog } from "./withholding-dialog";

type Withholding = TaxWithholding;

function BillLink({ id }: { id: string }) {
  const bill = useBill(id);
  return (
    <TextLink href={`/purchases/bills/${encodeURIComponent(id)}`}>
      {bill.data?.number ?? "…"}
    </TextLink>
  );
}

/** /v1/tax/withholdings: PPh 23 withheld from vendor bills. */
export function WithholdingsPage() {
  const t = useTranslations("withholdings");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const { byId: taxRates } = useTaxRates();
  const [vendor, setVendor] = useUrlParam("vendor", "");
  const [from, setFrom] = useUrlParam("date_from", "");
  const [to, setTo] = useUrlParam("date_to", "");
  const [creating, setCreating] = useState(false);

  const list = useCursorList("/v1/tax/withholdings", {
    filters: {
      ...(vendor && { vendorId: vendor }),
      ...(from && { dateFrom: toDate(from) }),
      ...(to && { dateTo: toDate(to) }),
    },
  });

  const columns: Column<Withholding>[] = [
    {
      id: "date",
      header: t("date"),
      cell: (row) => (
        <div>
          <p className="font-medium text-zinc-900 dark:text-white">
            {formatDay(row.withholdingDate)}
          </p>
          {row.certificateNumber && (
            <p className="text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
              {row.certificateNumber}
            </p>
          )}
        </div>
      ),
    },
    {
      id: "vendor",
      header: t("vendor"),
      cell: (row) => (
        <div className="min-w-0">
          <p className="text-zinc-900 dark:text-white">
            <PartyName kind="ap" id={row.vendorId} />
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            <BillLink id={row.apInvoiceId} />
          </p>
        </div>
      ),
    },
    {
      id: "rate",
      header: t("rate"),
      hideBelow: "lg",
      cell: (row) => {
        const rate = taxRates.get(row.taxRateId);
        return (
          <span className="text-zinc-600 dark:text-zinc-300">{rate ? taxLabel(rate) : "—"}</span>
        );
      },
    },
    {
      id: "base",
      header: t("base"),
      align: "right",
      hideBelow: "md",
      cell: (row) => formatMoney(row.baseAmount, row.currency),
    },
    {
      id: "amount",
      header: t("amount"),
      align: "right",
      cell: (row) => (
        <span className="font-medium text-zinc-900 dark:text-white">
          {formatMoney(row.amount, row.currency)}
        </span>
      ),
    },
    {
      id: "journal",
      header: t("journal"),
      srOnly: true,
      align: "right",
      hideBelow: "sm",
      cell: (row) =>
        row.journalEntryId && (
          <TextLink
            href={`/accounting/journal/${encodeURIComponent(row.journalEntryId)}`}
            className="text-sm font-medium"
          >
            {t("viewJournal")}
          </TextLink>
        ),
    },
  ];

  const createButton = (
    <Can>
      <Button onClick={() => setCreating(true)}>
        <PlusIcon aria-hidden="true" className="size-5" />
        {t("create")}
      </Button>
    </Can>
  );

  return (
    <PageContainer wide>
      <PageHeader title={t("title")} description={t("description")} actions={createButton} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <PartyField
          kind="ap"
          value={vendor}
          onChange={setVendor}
          label={t("vendor")}
          anyLabel={t("anyVendor")}
        />
        <TextField
          label={t("dateFrom")}
          type="date"
          value={from}
          max={to || undefined}
          onChange={(e) => setFrom(e.target.value)}
        />
        <TextField
          label={t("dateTo")}
          type="date"
          value={to}
          min={from || undefined}
          onChange={(e) => setTo(e.target.value)}
        />
      </div>
      <DataTable
        list={list}
        columns={columns}
        rowKey={(row) => row.id}
        filtered={Boolean(vendor || from || to)}
        empty={
          <EmptyState
            icon={ReceiptPercentIcon}
            title={t("empty")}
            description={t("emptyBody")}
            action={createButton}
          />
        }
      />
      {creating && <WithholdingDialog onClose={() => setCreating(false)} />}
    </PageContainer>
  );
}
