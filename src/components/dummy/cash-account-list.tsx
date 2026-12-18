"use client";

// `/dummy/accounting/cash-accounts`: the bank accounts, e-wallets and cash the company holds, with
// what is in each now. The card on top adds them up: rupiah per kind, other currencies apart (no
// conversion), and the statement lines still to match.

import { ListBulletIcon, PlusIcon } from "@heroicons/react/20/solid";
import { EyeIcon, PencilSquareIcon } from "@heroicons/react/16/solid";
import { BuildingLibraryIcon } from "@heroicons/react/24/outline";
import { RowMenu } from "@zerpto/ui";
import Decimal from "decimal.js";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { type Column, DataTable, type SortItem } from "@/components/ui/data-table";
import { Section } from "@/components/ui/detail";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextLink } from "@/components/ui/text-link";
import { TrendLine } from "@/components/charts/trend-line";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useArchiveCashAccount } from "./cash-account-archive";
import { KIND_ICON, KIND_TONE } from "./cash-account-kind";
import {
  type CashAccount,
  CASH_ACCOUNTS_PATH,
  CASH_KINDS,
  type CashKind,
  cashAccountHref,
  ledgerLabel,
} from "./cash-accounts-data";
import { useCashAccounts } from "./cash-accounts-store";
import {
  balanceOf,
  lastReconciledOf,
  MONTHS,
  monthlyBalancesOf,
  unmatchedLinesOf,
} from "./cash-movements-data";
import { PATH } from "./dummy-data";
import { FigureCard, FigureCards } from "./figure-card";
import { IconTile } from "./icon-tile";
import { matchesQuery, staticList } from "./line-table";

const YEAR = MONTHS[0].slice(0, 4);

type Row = {
  account: CashAccount;
  balance: Decimal;
  /** The balance at the end of each month this year. */
  monthly: Decimal[];
  unmatched: number;
  reconciled?: string;
};

const FILTERS = ["all", ...CASH_KINDS, "archived"] as const;
type Filter = (typeof FILTERS)[number];

function inFilter({ account }: Row, filter: Filter) {
  if (filter === "all") return true;
  if (filter === "archived") return account.status === "archived";
  return account.status === "active" && account.kind === filter;
}

const COMPARE: Record<string, (a: Row, b: Row) => number> = {
  name: (a, b) => a.account.name.localeCompare(b.account.name),
  balance: (a, b) => a.balance.comparedTo(b.balance),
};

/** The bank's name, the e-wallet's provider, or who holds the cash. */
const institution = (a: CashAccount) =>
  a.kind === "bank" ? a.bankName : a.kind === "e_wallet" ? a.provider : a.custodian;
/** The bank account number, or the phone an e-wallet is registered to. */
const number = (a: CashAccount) => (a.kind === "bank" ? a.accountNumber : a.phone);

export function CashAccountList() {
  const t = useTranslations("dummy.cashAccounts");
  const tp = useTranslations("dummy.po");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const router = useRouter();
  const accounts = useCashAccounts();
  const { menuFor, dialog } = useArchiveCashAccount();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<SortItem[]>([]);

  const all = useMemo<Row[]>(
    () =>
      accounts.map((account) => ({
        account,
        balance: balanceOf(account),
        monthly: monthlyBalancesOf(account).map((m) => m.balance),
        unmatched: unmatchedLinesOf(account.id),
        reconciled: lastReconciledOf(account.id),
      })),
    [accounts],
  );

  const rows = all
    .filter(
      (row) =>
        inFilter(row, filter) &&
        matchesQuery(
          query,
          row.account.name,
          institution(row.account),
          number(row.account),
          row.account.holder,
          ledgerLabel(row.account.ledgerAccount),
        ),
    )
    .sort((a, b) => {
      for (const { id, direction } of sort) {
        const result = COMPARE[id](a, b);
        if (result !== 0) return direction === "asc" ? result : -result;
      }
      return 0;
    });

  const monthLabel = (month: string) =>
    format.dateTime(new Date(`${month}-01T00:00:00`), { month: "short", year: "numeric" });
  const money = (row: Row) => formatMoney(row.balance.toString(), row.account.currency);
  const kindLabel = (kind: CashKind) => t(`kinds.${kind}`);
  const status = (a: CashAccount) => (
    <Badge tone={a.status === "active" ? "success" : "neutral"} dot>
      {t(`status.${a.status}`)}
    </Badge>
  );
  const reconciled = (row: Row) =>
    row.account.kind !== "bank"
      ? "—"
      : row.reconciled
        ? formatDay(row.reconciled)
        : t("list.never");

  // The band: rupiah per kind, then each other currency on its own, never converted.
  const active = all.filter((row) => row.account.status === "active");
  const rupiah = active.filter((row) => row.account.currency === "IDR");
  const total = (list: Row[]) => list.reduce((sum, row) => sum.plus(row.balance), new Decimal(0));
  const others = [...new Set(active.map((row) => row.account.currency))].filter((c) => c !== "IDR");
  const unmatched = all.reduce((n, row) => n + row.unmatched, 0);
  const unmatchedAccounts = all.filter((row) => row.unmatched > 0).length;
  // Each balance card's trend: the same accounts' balances added up at each month end.
  const monthly = (list: Row[]) =>
    MONTHS.map((_, i) => list.reduce((sum, row) => sum.plus(row.monthly[i]), new Decimal(0)));
  const figures: {
    label: string;
    value: string;
    note?: string;
    danger?: boolean;
    trend?: { currency: string; values: Decimal[] };
  }[] = [
    {
      label: t("list.figures.total"),
      value: formatMoney(total(rupiah).toString(), "IDR"),
      note: t("list.figures.accounts", { count: rupiah.length }),
      trend: { currency: "IDR", values: monthly(rupiah) },
    },
    ...CASH_KINDS.map((kind) => {
      const ofKind = rupiah.filter((row) => row.account.kind === kind);
      return {
        label: t(`list.figures.${kind}`),
        value: formatMoney(total(ofKind).toString(), "IDR"),
        note: t("list.figures.accounts", { count: ofKind.length }),
        trend: { currency: "IDR", values: monthly(ofKind) },
      };
    }),
    ...others.map((currency) => {
      const inCurrency = active.filter((row) => row.account.currency === currency);
      return {
        label: t("list.figures.inCurrency", { currency }),
        value: formatMoney(total(inCurrency).toString(), currency),
        note: t("list.figures.notConverted"),
        trend: { currency, values: monthly(inCurrency) },
      };
    }),
    {
      label: t("list.figures.unmatched"),
      value: format.number(unmatched),
      note: t("list.figures.unmatchedNote", { count: unmatchedAccounts }),
      danger: unmatched > 0,
    },
  ];

  const columns: Column<Row>[] = [
    {
      id: "name",
      header: t("list.cols.name"),
      frozen: true,
      sortable: true,
      cell: (row) => (
        <>
          <span className="flex items-center gap-2">
            <IconTile icon={KIND_ICON[row.account.kind]} tone={KIND_TONE[row.account.kind]} />
            <TextLink
              href={cashAccountHref(row.account.id)}
              className="block max-w-44 truncate font-medium text-zinc-900 sm:max-w-64 dark:text-white"
            >
              {row.account.name}
            </TextLink>
          </span>
          <span className="mt-1 flex flex-col items-start gap-1 text-zinc-500 lg:hidden dark:text-zinc-400">
            <span>
              {[kindLabel(row.account.kind), institution(row.account)].filter(Boolean).join(" · ")}
            </span>
            {number(row.account) && <span className="font-mono">{number(row.account)}</span>}
            {row.account.status === "archived" && status(row.account)}
          </span>
        </>
      ),
    },
    {
      id: "kind",
      header: t("list.cols.kind"),
      hideBelow: "lg",
      cell: (row) => kindLabel(row.account.kind),
    },
    {
      id: "institution",
      header: t("list.cols.institution"),
      hideBelow: "lg",
      cell: (row) => (
        <span className="block max-w-40 truncate">{institution(row.account) || "—"}</span>
      ),
    },
    {
      id: "number",
      header: t("list.cols.number"),
      hideBelow: "lg",
      cell: (row) =>
        number(row.account) ? (
          <span className="font-mono text-xs">{number(row.account)}</span>
        ) : (
          "—"
        ),
    },
    {
      id: "currency",
      header: t("list.cols.currency"),
      hideBelow: "xl",
      cell: (row) => row.account.currency,
    },
    {
      id: "ledger",
      header: t("list.cols.ledger"),
      hideBelow: "xl",
      cell: (row) => (
        <span className="block max-w-56 truncate">{ledgerLabel(row.account.ledgerAccount)}</span>
      ),
    },
    {
      id: "balance",
      header: t("list.cols.balance"),
      align: "right",
      sortable: true,
      cell: (row) => (
        <span
          className={
            row.balance.isNegative()
              ? "text-danger-700 dark:text-danger-400 font-medium tabular-nums"
              : "font-medium text-zinc-900 tabular-nums dark:text-white"
          }
        >
          {money(row)}
        </span>
      ),
    },
    {
      id: "reconciled",
      header: t("list.cols.reconciled"),
      hideBelow: "xl",
      cell: reconciled,
    },
    {
      id: "unmatched",
      header: t("list.cols.unmatched"),
      align: "right",
      hideBelow: "xl",
      cell: (row) =>
        row.account.kind !== "bank" ? (
          "—"
        ) : (
          <span className={row.unmatched > 0 ? "text-danger-700 dark:text-danger-400" : undefined}>
            {format.number(row.unmatched)}
          </span>
        ),
    },
    {
      id: "status",
      header: t("list.cols.status"),
      hideBelow: "lg",
      cell: (row) => status(row.account),
    },
    {
      id: "menu",
      header: t("list.actions"),
      srOnly: true,
      narrow: true,
      cell: ({ account }) => (
        <RowMenu
          label={t("list.actions")}
          items={[
            {
              label: t("list.view"),
              icon: EyeIcon,
              onClick: () => router.push(cashAccountHref(account.id)),
            },
            {
              label: t("list.edit"),
              icon: PencilSquareIcon,
              onClick: () => router.push(`${cashAccountHref(account.id)}/edit`),
            },
            ...menuFor(account),
          ]}
        />
      ),
    },
  ];

  return (
    <PageContainer>
      <PageHeader
        icon={BuildingLibraryIcon}
        title={t("title")}
        badge={<Badge>{tp("sampleData")}</Badge>}
        crumbs={[{ label: tp("crumb"), href: PATH }, { label: t("title") }]}
        actions={
          <TextLink href={`${CASH_ACCOUNTS_PATH}/new`} variant="primary">
            <PlusIcon aria-hidden="true" className="size-4" />
            {t("list.new")}
          </TextLink>
        }
      />
      {/* One card per sum above the table; the table itself stays full width. */}
      <FigureCards>
        {figures.map((figure) => (
          <FigureCard
            key={figure.label}
            label={figure.label}
            value={figure.value}
            note={figure.note}
            danger={figure.danger}
            chart={
              figure.trend && (
                <TrendLine
                  data={figure.trend.values.map((value, i) => ({
                    label: monthLabel(MONTHS[i]),
                    value: value.toNumber(),
                  }))}
                  series={t("list.figures.trendSeries")}
                  formatValue={(value) => formatMoney(String(value), figure.trend!.currency)}
                  ariaLabel={t("list.figures.trend", { label: figure.label, year: YEAR })}
                />
              )
            }
          />
        ))}
      </FigureCards>
      <Section>
        <DataTable
          list={staticList(rows)}
          columns={columns}
          rowKey={(row) => row.account.id}
          empty={<EmptyState icon={ListBulletIcon} title={t("list.empty")} />}
          filtered={query.trim() !== "" || filter !== "all"}
          isSearchable
          searchValue={query}
          onSearchChange={setQuery}
          searchPlaceholder={t("list.search")}
          filters={
            <SegmentedControl
              label={t("list.filter")}
              size="sm"
              value={filter}
              onChange={setFilter}
              options={FILTERS.map((value) => ({
                value,
                label: `${t(`list.filters.${value}`)} · ${all.filter((row) => inFilter(row, value)).length}`,
              }))}
            />
          }
          sort={sort}
          onSortChange={setSort}
        />
      </Section>
      {dialog}
    </PageContainer>
  );
}
