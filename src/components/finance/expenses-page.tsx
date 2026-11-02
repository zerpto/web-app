"use client";

import { CreditCardIcon, PlusIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ShortcutBadge, useShortcut } from "@/components/app/shortcuts";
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
import { ExpenseStatusBadge } from "./status-badges";
import type { ListRow } from "@/lib/api/use-cursor-list";

type Expense = ListRow<"/v1/expenses">;

const STATUSES = ["draft", "posted", "cancelled", "void"] as const;

/** /v1/expenses: money spent straight from a cash or bank account, no vendor bill involved. */
export function ExpensesPage() {
  const t = useTranslations("expenses");
  const c = useCrumbs();
  const router = useRouter();
  useShortcut("n", t("create"), () => router.push("/purchases/expenses/new"));
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const { byId: cashAccounts } = useCashAccounts();
  const [vendor, setVendor] = useUrlParam("vendor", "");
  const [status, setStatus] = useUrlParam<string>("status", "", STATUSES);
  const [query, setQuery] = useUrlSearch();
  const q = useDebouncedValue(query.trim());

  const list = useCursorList("/v1/expenses", {
    filters: {
      ...(q && { q }),
      ...(vendor && { vendorId: vendor }),
      ...(status && { status: status as never }),
    } as never,
  });

  const columns: Column<Expense>[] = [
    {
      id: "date",
      header: t("date"),
      cell: (expense) => (
        <div className="min-w-0">
          <Link
            href={`/purchases/expenses/${encodeURIComponent(expense.id)}`}
            className="hover:text-brand-700 focus-visible:outline-brand-600 dark:hover:text-brand-400 font-medium text-zinc-900 hover:underline focus-visible:outline-2 dark:text-white"
          >
            {expense.number}
          </Link>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {formatDay(expense.expenseDate)}
          </p>
        </div>
      ),
    },
    {
      id: "payee",
      header: t("payee"),
      cell: (expense) =>
        expense.vendorId ? (
          <PartyName kind="ap" id={expense.vendorId} />
        ) : (
          <span className="text-zinc-600 dark:text-zinc-300">{expense.payeeName ?? "—"}</span>
        ),
    },
    {
      id: "method",
      header: t("method"),
      hideBelow: "md",
      cell: (expense) => (expense.method ? t(`methods.${expense.method}`) : "—"),
    },
    {
      id: "paid-from",
      header: t("paidFrom"),
      hideBelow: "lg",
      cell: (expense) => {
        const account = cashAccounts.get(expense.paidVia.cashAccountId ?? "");
        return account ? cashAccountLabel(account) : "—";
      },
    },
    {
      id: "status",
      header: t("statusLabel"),
      cell: (expense) => <ExpenseStatusBadge status={expense.status} />,
    },
    {
      id: "total",
      header: t("total"),
      align: "right",
      cell: (expense) => (
        <span className="font-medium text-zinc-900 dark:text-white">
          {formatMoney(expense.total, expense.currency)}
        </span>
      ),
    },
  ];

  const createButton = (
    <Link href="/purchases/expenses/new" className={buttonStyles("primary")}>
      <PlusIcon aria-hidden="true" className="size-5" />
      {t("create")}
      <ShortcutBadge shortcut="n" />
    </Link>
  );

  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={createButton}
        crumbs={c.nav("/purchases/expenses")}
      />

      <Section.Wrapper>
        <Section>
          <DataTable
            list={list}
            columns={columns}
            rowKey={(expense) => expense.id}
            filtered={Boolean(vendor) || Boolean(status) || Boolean(q)}
            isSearchable
            searchValue={query}
            onSearchChange={setQuery}
            filters={
              <>
                <div className="w-full sm:w-64">
                  <PartyField
                    kind="ap"
                    value={vendor}
                    onChange={setVendor}
                    label={t("payee")}
                    anyLabel={t("anyVendor")}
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
                icon={CreditCardIcon}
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
