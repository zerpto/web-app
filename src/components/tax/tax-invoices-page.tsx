"use client";

import {
  ArrowTopRightOnSquareIcon,
  DocumentArrowDownIcon,
  HashtagIcon,
  ReceiptPercentIcon,
} from "@heroicons/react/24/outline";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PartyField } from "@/components/finance/party-field";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { type Column, DataTable } from "@/components/ui/data-table";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { RowMenu } from "@/components/ui/row-menu";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextField } from "@/components/ui/text-field";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useFormatDay, useFormatMoney, toDate } from "@/lib/format";
import { useUrlParam } from "@/lib/use-url-state";
import {
  TAX_INVOICE_STATUSES,
  type TaxInvoice,
  type TaxInvoiceStatus,
  useTaxInvoiceCount,
  useTaxSettings,
} from "@/lib/tax";
import { TaxExportDialog } from "./export-dialog";
import { TaxInvoiceBadge } from "./status-badges";
import { TaxNumberDialog } from "./tax-number-dialog";

/** /v1/tax/invoices: faktur pajak data from posted sales invoices, through export to a recorded number. */
export function TaxInvoicesPage() {
  const t = useTranslations("taxInvoices");
  const tc = useTranslations("common");
  const ts = useTranslations("taxInvoices.status");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const router = useRouter();
  const settings = useTaxSettings();
  const [status, setStatus] = useUrlParam<TaxInvoiceStatus | "all">("status", "all", [
    "all",
    ...TAX_INVOICE_STATUSES,
  ]);
  const [customer, setCustomer] = useUrlParam("customer", "");
  const [from, setFrom] = useUrlParam("date_from", "");
  const [to, setTo] = useUrlParam("date_to", "");
  const [exporting, setExporting] = useState(false);
  const [numbering, setNumbering] = useState<TaxInvoice | null>(null);
  const filtered = status !== "all" || Boolean(customer) || Boolean(from) || Boolean(to);
  const notPkp = settings.data ? !settings.data.pkpStatus : false;

  const list = useCursorList("/v1/tax/invoices", {
    filters: {
      ...(status !== "all" && { status }),
      ...(customer && { customerId: customer }),
      ...(from && { dateFrom: toDate(from) }),
      ...(to && { dateTo: toDate(to) }),
    },
  });

  const columns: Column<TaxInvoice>[] = [
    {
      id: "number",
      header: t("taxNumber"),
      cell: (invoice) => (
        <div className="min-w-0">
          {invoice.taxInvoiceNumber ? (
            <p className="font-medium text-zinc-900 tabular-nums dark:text-white">
              {invoice.taxInvoiceNumber}
            </p>
          ) : (
            <p className="text-zinc-400 dark:text-zinc-500">{t("noNumber")}</p>
          )}
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{formatDay(invoice.date)}</p>
        </div>
      ),
    },
    {
      id: "customer",
      header: t("customer"),
      cell: (invoice) => (
        <div className="min-w-0">
          <p className="text-zinc-900 dark:text-white">{invoice.customerName}</p>
          {invoice.customerTaxId ? (
            <p className="text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
              {invoice.customerTaxId}
            </p>
          ) : invoice.status === "cancelled" ? null : (
            <Link href={`/sales/customers/${encodeURIComponent(invoice.customerId)}/edit`}>
              <Badge tone="warning" className="mt-0.5">
                {t("missingTaxId")}
              </Badge>
            </Link>
          )}
        </div>
      ),
    },
    {
      id: "dpp",
      header: t("dpp"),
      align: "right",
      hideBelow: "md",
      cell: (invoice) => formatMoney(invoice.dpp, invoice.currency),
    },
    {
      id: "ppn",
      header: t("ppn"),
      align: "right",
      cell: (invoice) => (
        <span
          className={clsx(
            "font-medium",
            invoice.status === "cancelled"
              ? "text-zinc-400 line-through"
              : "text-zinc-900 dark:text-white",
          )}
        >
          {formatMoney(invoice.ppn, invoice.currency)}
        </span>
      ),
    },
    {
      id: "status",
      header: tc("status"),
      cell: (invoice) => <TaxInvoiceBadge status={invoice.status} />,
    },
    {
      id: "actions",
      header: tc("actions"),
      srOnly: true,
      align: "right",
      cell: (invoice) => (
        <div className="flex items-center justify-end gap-1">
          {invoice.status === "exported" && (
            <Button variant="secondary" size="sm" onClick={() => setNumbering(invoice)}>
              <HashtagIcon aria-hidden="true" className="size-4" />
              {t("recordNumber")}
            </Button>
          )}
          <RowMenu
            items={[
              {
                label: t("viewInvoice"),
                icon: ArrowTopRightOnSquareIcon,
                view: true,
                onClick: () =>
                  router.push(`/sales/invoices/${encodeURIComponent(invoice.arInvoiceId)}`),
              },
              {
                label: t("editNumber"),
                icon: HashtagIcon,
                onClick: () => setNumbering(invoice),
                hidden: invoice.status !== "issued",
              },
            ]}
          />
        </div>
      ),
    },
  ];

  return (
    <PageContainer wide>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button onClick={() => setExporting(true)} disabled={notPkp}>
            <DocumentArrowDownIcon aria-hidden="true" className="size-5" />
            {t("export")}
          </Button>
        }
      />

      {notPkp && (
        <Alert tone="info">
          {t("notPkp")}{" "}
          <Link
            href="/settings/tax"
            className="text-brand-700 dark:text-brand-400 font-medium underline"
          >
            {t("openTaxProfile")}
          </Link>
        </Alert>
      )}

      <Pipeline status={status} onSelect={setStatus} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-4">
          <SegmentedControl
            label={tc("status")}
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: tc("all") },
              ...TAX_INVOICE_STATUSES.map((value) => ({ value, label: ts(value) })),
            ]}
          />
        </div>
        <PartyField
          kind="ar"
          value={customer}
          onChange={setCustomer}
          label={t("customer")}
          anyLabel={t("anyCustomer")}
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
        rowKey={(invoice) => invoice.id}
        filtered={filtered}
        empty={
          <EmptyState icon={ReceiptPercentIcon} title={t("empty")} description={t("emptyBody")} />
        }
      />

      {exporting && <TaxExportDialog onClose={() => setExporting(false)} />}
      <TaxNumberDialog key={numbering?.id} invoice={numbering} onClose={() => setNumbering(null)} />
    </PageContainer>
  );
}

/** The three stages an invoice moves through, with how many wait in each; click to filter. */
function Pipeline({
  status,
  onSelect,
}: {
  status: TaxInvoiceStatus | "all";
  onSelect: (status: TaxInvoiceStatus | "all") => void;
}) {
  const t = useTranslations("taxInvoices");
  const pending = useTaxInvoiceCount("pending");
  const exported = useTaxInvoiceCount("exported");
  const steps = [
    { id: "pending", count: pending, tone: "text-danger-600 dark:text-danger-400" },
    { id: "exported", count: exported, tone: "text-brand-600 dark:text-brand-400" },
    { id: "issued", count: null, tone: "text-accent-600 dark:text-accent-400" },
  ] as const;

  return (
    <ol className="grid gap-3 sm:grid-cols-3" aria-label={t("pipeline")}>
      {steps.map(({ id, count, tone }, index) => (
        <li key={id}>
          <button
            type="button"
            onClick={() => onSelect(status === id ? "all" : id)}
            aria-pressed={status === id}
            className={clsx(
              "focus-visible:outline-brand-600 flex h-full w-full items-start gap-3 rounded-2xl p-4 text-left ring-1 transition focus-visible:outline-2",
              status === id
                ? "bg-brand-50 ring-brand-300 dark:bg-brand-500/10 dark:ring-brand-500/40"
                : "bg-white ring-zinc-200 hover:ring-zinc-300 dark:bg-white/5 dark:ring-white/10 dark:hover:ring-white/20",
            )}
          >
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-zinc-100 text-xs font-semibold text-zinc-600 dark:bg-white/10 dark:text-zinc-300">
              {index + 1}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-medium text-zinc-900 dark:text-white">
                {t(`steps.${id}.title`)}
              </span>
              {count && (
                <span className={clsx("mt-0.5 block text-2xl font-semibold tabular-nums", tone)}>
                  {count.isPending ? "…" : count.more ? `${count.count}+` : count.count}
                </span>
              )}
              <span className="mt-1 block text-xs text-zinc-500 dark:text-zinc-400">
                {t(`steps.${id}.body`)}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
