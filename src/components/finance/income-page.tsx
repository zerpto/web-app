"use client";

import { ArrowDownTrayIcon, PlusIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { SelectField } from "@/components/ui/select-field";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { Section } from "@/components/ui/detail";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useCrumbs } from "@/lib/breadcrumbs";
import { cashAccountLabel, useCashAccounts } from "@/lib/cash";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useUrlParam, useUrlSearch } from "@/lib/use-url-state";
import { PartyField } from "./party-field";
import { PartyName } from "./lookups";
import { IncomeStatusBadge } from "./status-badges";
import type { ListRow } from "@/lib/api/use-cursor-list";

type Income = ListRow<"/v1/income">;

const STATUSES = ["draft", "posted", "cancelled", "void"] as const;

/** /v1/income: money received straight into a cash or bank account, no customer invoice needed. */
export function IncomePage() {
  const t = useTranslations("income");
  const c = useCrumbs();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const { byId: cashAccounts } = useCashAccounts();
  const [customer, setCustomer] = useUrlParam("customer", "");
  const [status, setStatus] = useUrlParam<string>("status", "", STATUSES);
  const [query, setQuery] = useUrlSearch();
  const q = useDebouncedValue(query.trim());

  const list = useCursorList("/v1/income", {
    filters: {
      ...(q && { q }),
      ...(customer && { customerId: customer }),
      ...(status && { status: status as never }),
    } as never,
  });

  const columns: Column<Income>[] = [
    {
      id: "date",
      header: t("date"),
      cell: (income) => (
        <div className="min-w-0">
          <Link
            href={`/sales/income/${encodeURIComponent(income.id)}`}
            className="hover:text-brand-700 focus-visible:outline-brand-600 dark:hover:text-brand-400 font-medium text-zinc-900 hover:underline focus-visible:outline-2 dark:text-white"
          >
            {income.number}
          </Link>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{formatDay(income.incomeDate)}</p>
        </div>
      ),
    },
    {
      id: "payer",
      header: t("payer"),
      cell: (income) =>
        income.customerId ? (
          <PartyName kind="ar" id={income.customerId} />
        ) : (
          <span className="text-zinc-600 dark:text-zinc-300">{income.payerName ?? "—"}</span>
        ),
    },
    {
      id: "method",
      header: t("method"),
      hideBelow: "md",
      cell: (income) => (income.method ? t(`methods.${income.method}`) : "—"),
    },
    {
      id: "paid-into",
      header: t("paidInto"),
      hideBelow: "lg",
      cell: (income) => {
        const account = cashAccounts.get(income.cashAccountId);
        return account ? cashAccountLabel(account) : "—";
      },
    },
    {
      id: "status",
      header: t("statusLabel"),
      cell: (income) => <IncomeStatusBadge status={income.status} />,
    },
    {
      id: "total",
      header: t("total"),
      align: "right",
      cell: (income) => (
        <span className="font-medium text-zinc-900 dark:text-white">
          {formatMoney(income.total, income.currency)}
        </span>
      ),
    },
  ];

  const createButton = (
    <Link href="/sales/income/new" className={buttonStyles("primary")}>
      <PlusIcon aria-hidden="true" className="size-5" />
      {t("create")}
    </Link>
  );

  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={createButton}
        crumbs={c.nav("/sales/income")}
      />

      <Section.Wrapper>
        <Section>
          <DataTable
            list={list}
            columns={columns}
            rowKey={(income) => income.id}
            filtered={Boolean(customer) || Boolean(status) || Boolean(q)}
            isSearchable
            searchValue={query}
            onSearchChange={setQuery}
            filters={
              <>
                <div className="w-full sm:w-64">
                  <PartyField
                    kind="ar"
                    value={customer}
                    onChange={setCustomer}
                    label={t("payer")}
                    anyLabel={t("anyCustomer")}
                    compact
                  />
                </div>
                <div className="w-full sm:w-48">
                  <SelectField
                    compact
                    label={t("statusLabel")}
                    value={status}
                    onChange={setStatus}
                    options={[
                      { value: "", label: t("anyStatus") },
                      ...STATUSES.map((value) => ({ value, label: t(`status.${value}`) })),
                    ]}
                  />
                </div>
              </>
            }
            empty={
              <EmptyState
                icon={ArrowDownTrayIcon}
                title={t("empty")}
                description={t("emptyBody")}
                action={createButton}
              />
            }
          />
        </Section>
      </Section.Wrapper>
    </PageContainer>
  );
}
