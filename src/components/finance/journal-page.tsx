"use client";

import type { JournalEntry } from "@zerpto/sdk";
import { PlusIcon, QueueListIcon } from "@heroicons/react/24/outline";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { ComboboxField } from "@/components/ui/combobox-field";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Section } from "@/components/ui/detail";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { useAllRows, useCursorList } from "@/lib/api/use-cursor-list";
import { accountOptions, useAccounts } from "@/lib/finance";
import { useFormatDay, useFormatMoney, toDate } from "@/lib/format";
import { JournalBadge } from "./status-badges";

type Entry = JournalEntry;
type Source = Entry["source"];
const SOURCES: Source[] = [
  "manual",
  "ar_invoice",
  "ar_payment",
  "ap_invoice",
  "ap_payment",
  "income",
  "expense",
  "goods_receipt",
  "delivery",
  "stock_adjustment",
  "bank_adjustment",
  "cash_transfer",
  "credit_card_payment",
  "asset_depreciation",
  "asset_disposal",
  "tax_withholding",
  "purchase_return",
  "ap_credit_note",
  "ap_credit_note_refund",
];

export function entryTotal(entry: Pick<Entry, "lines">) {
  return entry.lines.reduce((sum, line) => sum.plus(line.debit), new Decimal(0));
}

/** /v1/gl/journal-entries: every ledger entry, filterable. */
export function JournalPage() {
  const t = useTranslations("journal");
  const tc = useTranslations("common");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const { accounts } = useAccounts();
  // The filters live in the URL (?source=&date_from=&date_to=&account=&period=) so a filtered
  // list can be linked to from other pages.
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const source = (SOURCES.includes(params.get("source") as Source) ? params.get("source") : "") as
    Source | "";
  const dateFrom = params.get("date_from") ?? "";
  const dateTo = params.get("date_to") ?? "";
  const account = params.get("account") ?? "";
  const period = params.get("period") ?? "";
  function setFilter(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }
  const setSource = (value: string) => setFilter("source", value);
  const setDateFrom = (value: string) => setFilter("date_from", value);
  const setDateTo = (value: string) => setFilter("date_to", value);
  const setAccount = (value: string) => setFilter("account", value);
  const setPeriod = (value: string) => setFilter("period", value);
  const periods = useAllRows("/v1/gl/periods");

  const accountChoices = useMemo(
    () => [
      { value: "", label: t("anyAccount") },
      ...accountOptions(accounts, { postableOnly: false }),
    ],
    [accounts, t],
  );

  const filters = {
    ...(source && { source: source as never }),
    ...(dateFrom && { dateFrom: toDate(dateFrom) }),
    ...(dateTo && { dateTo: toDate(dateTo) }),
    ...(account && { accountId: account }),
    ...(period && { periodId: period }),
  };
  const list = useCursorList("/v1/gl/journal-entries", { filters });
  const filtered = Object.keys(filters).length > 0;

  const columns: Column<Entry>[] = [
    {
      id: "number",
      header: t("number"),
      cell: (entry) => (
        <div className="min-w-0">
          <Link
            href={`/accounting/journal/${encodeURIComponent(entry.id)}`}
            className="hover:text-brand-700 focus-visible:outline-brand-600 dark:hover:text-brand-400 font-medium text-zinc-900 hover:underline focus-visible:outline-2 dark:text-white"
          >
            {entry.number}
          </Link>
          <p className="max-w-xs truncate text-xs text-zinc-500 dark:text-zinc-400">
            {entry.description}
          </p>
          <p className="text-xs text-zinc-500 sm:hidden dark:text-zinc-400">
            {formatDay(entry.date)}
          </p>
        </div>
      ),
    },
    { id: "date", header: t("date"), hideBelow: "sm", cell: (entry) => formatDay(entry.date) },
    {
      id: "source",
      header: t("source"),
      hideBelow: "md",
      cell: (entry) => <Badge>{t(`sources.${entry.source}`)}</Badge>,
    },
    {
      id: "amount",
      header: t("amount"),
      align: "right",
      cell: (entry) => (
        <span className="font-medium text-zinc-900 dark:text-white">
          {formatMoney(entryTotal(entry), entry.currency)}
        </span>
      ),
    },
    {
      id: "status",
      header: tc("status"),
      hideBelow: "sm",
      cell: (entry) => <JournalBadge status={entry.status} />,
    },
  ];

  const newButton = (
    <Link href="/accounting/journal/new" className={buttonStyles("primary")}>
      <PlusIcon aria-hidden="true" className="size-5" />
      {t("create")}
    </Link>
  );

  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} actions={newButton} />

      <Section.Wrapper>
        <Section>
          <DataTable
            list={list}
            columns={columns}
            rowKey={(entry) => entry.id}
            filtered={filtered}
            filters={
              <>
                <div className="w-full sm:w-44">
                  <SelectField
                    label={t("source")}
                    value={source}
                    onChange={setSource}
                    options={[
                      { value: "", label: t("allSources") },
                      ...SOURCES.map((value) => ({ value, label: t(`sources.${value}`) })),
                    ]}
                  />
                </div>
                <div className="w-full sm:w-36">
                  <TextField
                    label={t("dateFrom")}
                    type="date"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                  />
                </div>
                <div className="w-full sm:w-36">
                  <TextField
                    label={t("dateTo")}
                    type="date"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                  />
                </div>
                <div className="w-full sm:w-56">
                  <ComboboxField
                    label={t("account")}
                    value={account}
                    onChange={setAccount}
                    options={accountChoices}
                    emptyText={tc("noResults")}
                  />
                </div>
                <div className="w-full sm:w-44">
                  <SelectField
                    label={t("period")}
                    value={period}
                    onChange={setPeriod}
                    options={[
                      { value: "", label: t("allPeriods") },
                      ...periods.rows.map((row) => ({ value: row.id, label: row.name })),
                    ]}
                  />
                </div>
                {filtered && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => router.replace(pathname, { scroll: false })}
                  >
                    {tc("clearFilters")}
                  </Button>
                )}
              </>
            }
            empty={
              <EmptyState
                icon={QueueListIcon}
                title={t("empty")}
                description={t("emptyBody")}
                action={newButton}
              />
            }
          />
        </Section>
      </Section.Wrapper>
    </PageContainer>
  );
}
