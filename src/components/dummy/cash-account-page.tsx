"use client";

// `/dummy/accounting/cash-accounts/[id]`: one cash account, read only. The header says where the
// money is and what is in it now; the body lists this month's money in and out with the balance
// after each, and for a bank account its statements and reconciliations. Changes are made on the
// edit page; archive and restore are in the "…" menu beside Edit (and on the edit page).

import { ListBulletIcon, PencilSquareIcon } from "@heroicons/react/20/solid";
import {
  BanknotesIcon,
  BuildingLibraryIcon,
  DevicePhoneMobileIcon,
} from "@heroicons/react/24/outline";
import { DocAside, DocAsideSection, DocCard, DocFigure, DocumentPage, FactRows } from "@zerpto/ui";
import Decimal from "decimal.js";
import { useFormatter, useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { NotFoundView } from "@/components/app/not-found-view";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { MonthlyBars } from "@/components/charts/monthly-bars";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { CopyButton } from "@/components/ui/copy-button";
import { type Column, DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextLink } from "@/components/ui/text-link";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useArchiveCashAccount } from "./cash-account-archive";
import { KIND_ICON, KIND_TONE } from "./cash-account-kind";
import {
  BANKS,
  type CashAccount,
  CASH_ACCOUNT_BY_ID,
  CASH_ACCOUNTS_PATH,
  type CashKind,
  cashAccountHref,
  ledgerLabel,
} from "./cash-accounts-data";
import { useCashAccount, useCashAccounts } from "./cash-accounts-store";
import {
  balanceOf,
  broughtForward,
  monthlyFlowsOf,
  type MovementRow,
  movementsOf,
  openReconciliationOf,
  type PendingMovement,
  pendingOf,
  type Reconciliation,
  reconciliationsOf,
  type Statement,
  statementsOf,
  statementWithUnmatched,
  THIS_MONTH,
  TODAY,
} from "./cash-movements-data";
import { PATH } from "./dummy-data";
import { IconTile } from "./icon-tile";
import { matchesQuery, staticList, tableCardBody } from "./line-table";

const PAGE_ICON: Record<CashKind, React.ComponentType<React.SVGProps<SVGSVGElement>>> = {
  bank: BuildingLibraryIcon,
  e_wallet: DevicePhoneMobileIcon,
  cash: BanknotesIcon,
};

const sumOf = (rows: { amount: Decimal }[], sign: 1 | -1) =>
  rows
    .map((row) => row.amount)
    .filter((amount) => (sign > 0 ? amount.isPositive() : amount.isNegative()))
    .reduce((total, amount) => total.plus(amount.abs()), new Decimal(0));

export function CashAccountPage({ id }: { id: string }) {
  const t = useTranslations("dummy.cashAccounts");
  const tp = useTranslations("dummy.po");
  const account = useCashAccount(id);
  useBreadcrumbTrail(
    account
      ? [
          { label: tp("crumb"), href: PATH },
          { label: t("title"), href: CASH_ACCOUNTS_PATH },
          { label: account.name },
        ]
      : null,
  );
  if (!account) return <NotFoundView />;
  return <CashAccountView account={account} />;
}

function CashAccountView({ account }: { account: CashAccount }) {
  const t = useTranslations("dummy.cashAccounts");
  const tp = useTranslations("dummy.po");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const money = (value: Decimal | string) => formatMoney(value.toString(), account.currency);
  const { menuFor, dialog } = useArchiveCashAccount();

  const balance = balanceOf(account);
  const movements = movementsOf(account);
  const pending = pendingOf(account.id);
  const moneyIn = sumOf(movements, 1);
  const moneyOut = sumOf(movements, -1);
  const pendingIn = sumOf(pending, 1);
  const pendingOut = sumOf(pending, -1);
  const open = openReconciliationOf(account.id);
  const unmatched = statementWithUnmatched(account.id);
  const month = format.dateTime(new Date(`${THIS_MONTH}-01T00:00:00`), {
    month: "long",
    year: "numeric",
  });

  const notes = [
    account.status === "archived" && (
      <Alert key="archived" tone="info">
        {account.archivedAt
          ? t("page.archivedOn", { date: formatDay(account.archivedAt) })
          : t("page.archived")}
      </Alert>
    ),
    open && (
      <Alert key="open" tone="info">
        {t("page.reconciling", {
          from: formatDay(open.periodStart),
          to: formatDay(open.periodEnd),
          difference: money(open.difference),
          lines: unmatched ? unmatched.lines - unmatched.matched : 0,
        })}
      </Alert>
    ),
    !open && unmatched && (
      <Alert key="unmatched" tone="info">
        {t("page.unmatched", {
          count: unmatched.lines - unmatched.matched,
          from: formatDay(unmatched.periodStart),
          to: formatDay(unmatched.periodEnd),
        })}
      </Alert>
    ),
  ].filter(Boolean);

  return (
    <DocumentPage
      icon={PAGE_ICON[account.kind]}
      kind={t(`kindNames.${account.kind}`)}
      title={account.name}
      pills={
        <>
          <Badge tone={account.status === "active" ? "success" : "neutral"} dot>
            {t(`status.${account.status}`)}
          </Badge>
          {account.currency !== "IDR" && <Badge>{account.currency}</Badge>}
          {account.defaultReceiving && <Badge tone="brand">{t("defaults.receivingShort")}</Badge>}
          {account.defaultPaying && <Badge tone="brand">{t("defaults.payingShort")}</Badge>}
        </>
      }
      tag={<Badge>{tp("sampleData")}</Badge>}
      action={
        <TextLink href={`${cashAccountHref(account.id)}/edit?from=detail`} variant="primary">
          <PencilSquareIcon aria-hidden="true" className="size-4" />
          {tp("actions.edit")}
        </TextLink>
      }
      menu={menuFor(account)}
      party={<AccountLine account={account} />}
      flow={notes.length > 0 && <div className="flex flex-col gap-2">{notes}</div>}
      figures={
        <>
          <DocFigure
            label={t("page.figures.balance")}
            value={money(balance)}
            tone={balance.isNegative() ? "danger" : undefined}
            note={t("page.figures.asOf", { date: formatDay(TODAY) })}
          />
          <DocFigure
            label={t("page.figures.in", { month })}
            value={money(moneyIn)}
            note={t("page.figures.movements", {
              count: movements.filter((m) => m.amount.isPositive()).length,
            })}
          />
          <DocFigure
            label={t("page.figures.out", { month })}
            value={money(moneyOut)}
            note={t("page.figures.movements", {
              count: movements.filter((m) => m.amount.isNegative()).length,
            })}
          />
          <DocFigure
            label={t("page.figures.pending")}
            value={pending.length ? format.number(pending.length) : "—"}
            note={
              pending.length
                ? t("page.figures.pendingNote", { in: money(pendingIn), out: money(pendingOut) })
                : t("page.figures.nothingPending")
            }
          />
          <FlowsFigure account={account} />
        </>
      }
      main={
        <>
          <ActivityCard account={account} month={month} />
          {pending.length > 0 && <PendingCard account={account} rows={pending} />}
        </>
      }
      aside={<AboutAccount account={account} />}
      overlay={dialog}
    />
  );
}

/** Under the name: where the account is, its number to copy, and who it belongs to. */
function AccountLine({ account }: { account: CashAccount }) {
  const t = useTranslations("dummy.cashAccounts");
  const muted = "text-zinc-600 dark:text-zinc-300";
  const bank = BANKS.find((b) => b.name === account.bankName);
  const number = account.kind === "bank" ? account.accountNumber : account.phone;
  const facts =
    account.kind === "bank"
      ? [bank?.full ?? account.bankName, account.holder, account.branch]
      : account.kind === "e_wallet"
        ? [account.provider, account.holder]
        : [t("page.heldBy", { name: account.custodian || "—" })];
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
      <span className="flex items-center gap-2">
        <IconTile icon={KIND_ICON[account.kind]} tone={KIND_TONE[account.kind]} />
        <span className={muted}>{facts.filter(Boolean).join(" · ")}</span>
      </span>
      {number && (
        <span className="flex items-center gap-1">
          <span className="font-mono text-zinc-900 dark:text-white">{number}</span>
          <CopyButton value={number} />
        </span>
      )}
      <span className="text-xs text-zinc-500 dark:text-zinc-400">
        {ledgerLabel(account.ledgerAccount)}
      </span>
    </div>
  );
}

/** Money in and out per month this year, as a figure card twice as wide as the others. */
function FlowsFigure({ account }: { account: CashAccount }) {
  const t = useTranslations("dummy.cashAccounts.page");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const year = TODAY.slice(0, 4);
  const data = monthlyFlowsOf(account.id).map((m) => ({
    label: format.dateTime(new Date(`${m.month}-01T00:00:00`), { month: "short" }),
    a: m.moneyIn.toNumber(),
    b: m.moneyOut.toNumber(),
  }));
  return (
    <div className="min-w-0 @lg:basis-full! @4xl:grow-[2]! @4xl:basis-96!">
      <MonthlyBars
        compact
        height={72}
        heading={
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("flows.title", { year })}</p>
        }
        data={data}
        seriesA={t("flows.in")}
        seriesB={t("flows.out")}
        formatValue={(value) => formatMoney(String(value), account.currency)}
        ariaLabel={t("flows.title", { year })}
      />
    </div>
  );
}

const TABS = ["movements", "statements", "reconciliations"] as const;
type Tab = (typeof TABS)[number];

/**
 * This month's movements, and for a bank account its statements and reconciliations, one at a
 * time. The open tab is kept in `?tab=` so a link or a reload opens it again.
 */
function ActivityCard({ account, month }: { account: CashAccount; month: string }) {
  const t = useTranslations("dummy.cashAccounts.page");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [query, setQuery] = useState("");
  // Only a bank account has statements to upload and reconcile.
  const tabs: Tab[] = account.kind === "bank" ? [...TABS] : ["movements"];
  const asked = params.get("tab");
  const tab: Tab = tabs.find((x) => x === asked) ?? "movements";
  const setTab = (next: Tab) =>
    router.replace(next === "movements" ? pathname : `${pathname}?tab=${next}`, { scroll: false });

  const movements = movementsOf(account);
  const statements = statementsOf(account.id);
  const reconciliations = reconciliationsOf(account.id);
  const counts: Record<Tab, number> = {
    movements: movements.length,
    statements: statements.length,
    reconciliations: reconciliations.length,
  };

  const subtitle =
    tab === "movements"
      ? t("movementsNote", {
          month,
          amount: formatMoney(broughtForward(account).toString(), account.currency),
        })
      : tab === "statements"
        ? t("statementsNote")
        : t("reconciliationsNote");

  const filters =
    tabs.length > 1 ? (
      <SegmentedControl
        label={t("activity")}
        size="sm"
        value={tab}
        onChange={(next) => {
          setQuery("");
          setTab(next);
        }}
        options={tabs.map((value) => ({
          value,
          label: t(`tabs.${value}`),
          badge: String(counts[value]),
        }))}
      />
    ) : undefined;

  return (
    <DocCard title={t("activity")} subtitle={subtitle} bodyClassName={tableCardBody}>
      {tab === "movements" && (
        <MovementsTable
          account={account}
          rows={movements}
          query={query}
          onQuery={setQuery}
          filters={filters}
        />
      )}
      {tab === "statements" && (
        <StatementsTable account={account} rows={statements} filters={filters} />
      )}
      {tab === "reconciliations" && (
        <ReconciliationsTable
          account={account}
          rows={reconciliations}
          filters={filters}
          formatDay={formatDay}
        />
      )}
    </DocCard>
  );
}

/** The other side of a movement: the customer or vendor, the other account, or what it paid for. */
function Party({ row }: { row: MovementRow | PendingMovement }) {
  const t = useTranslations("dummy.cashAccounts.page");
  const accounts = useCashAccounts();
  if (!row.otherAccount) return <span className="block max-w-64 truncate">{row.party}</span>;
  const other = accounts.find((a) => a.id === row.otherAccount) ??
    CASH_ACCOUNT_BY_ID.get(row.otherAccount) ?? { id: row.otherAccount, name: row.otherAccount };
  const link = (chunks: React.ReactNode) => (
    <TextLink href={cashAccountHref(other.id)}>{chunks}</TextLink>
  );
  return (
    <span className="block max-w-64 truncate">
      {t.rich(row.kind === "transferOut" ? "transferTo" : "transferFrom", {
        name: other.name,
        account: link,
      })}
    </span>
  );
}

function DocNumber({ row }: { row: { number?: string; href?: string } }) {
  if (!row.number) return <>—</>;
  return row.href ? (
    <TextLink href={row.href} className="font-mono text-xs">
      {row.number}
    </TextLink>
  ) : (
    <span className="font-mono text-xs">{row.number}</span>
  );
}

function MovementsTable({
  account,
  rows: all,
  query,
  onQuery,
  filters,
}: {
  account: CashAccount;
  rows: MovementRow[];
  query: string;
  onQuery: (value: string) => void;
  filters?: React.ReactNode;
}) {
  const t = useTranslations("dummy.cashAccounts");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const money = (value: Decimal) => formatMoney(value.toString(), account.currency);
  const accounts = useCashAccounts();
  const otherName = (id?: string) => accounts.find((a) => a.id === id)?.name;
  const rows = all.filter((row) =>
    matchesQuery(
      query,
      row.number,
      row.party,
      otherName(row.otherAccount),
      t(`movement.${row.kind}`),
    ),
  );
  const kind = (row: MovementRow) => t(`movement.${row.kind}`);

  const columns: Column<MovementRow>[] = [
    {
      id: "date",
      header: t("page.cols.date"),
      frozen: true,
      cell: (row) => (
        <>
          <span className="whitespace-nowrap text-zinc-900 dark:text-white">
            {formatDay(row.date)}
          </span>
          <span className="mt-0.5 flex flex-col gap-0.5 text-xs text-zinc-500 lg:hidden dark:text-zinc-400">
            <span>{kind(row)}</span>
            <Party row={row} />
          </span>
        </>
      ),
    },
    { id: "kind", header: t("page.cols.kind"), hideBelow: "lg", cell: kind },
    {
      id: "number",
      header: t("page.cols.number"),
      hideBelow: "md",
      cell: (row) => <DocNumber row={row} />,
    },
    {
      id: "party",
      header: t("page.cols.party"),
      hideBelow: "lg",
      cell: (row) => <Party row={row} />,
    },
    {
      id: "in",
      header: t("page.cols.in"),
      align: "right",
      cell: (row) =>
        row.amount.isPositive() ? (
          <span className="text-accent-700 dark:text-accent-400 font-medium tabular-nums">
            {money(row.amount)}
          </span>
        ) : (
          ""
        ),
    },
    {
      id: "out",
      header: t("page.cols.out"),
      align: "right",
      cell: (row) =>
        row.amount.isNegative() ? (
          <span className="font-medium text-zinc-900 tabular-nums dark:text-white">
            {money(row.amount.abs())}
          </span>
        ) : (
          ""
        ),
    },
    {
      id: "balance",
      header: t("page.cols.balance"),
      align: "right",
      hideBelow: "sm",
      cell: (row) => <span className="tabular-nums">{money(row.balance)}</span>,
    },
  ];

  return (
    <DataTable
      list={staticList(rows)}
      columns={columns}
      rowKey={(row) => row.key}
      empty={
        <EmptyState
          icon={ListBulletIcon}
          title={t("page.noMovements")}
          description={t("page.noMovementsBody")}
        />
      }
      filtered={query.trim() !== ""}
      isSearchable
      searchValue={query}
      onSearchChange={onQuery}
      searchPlaceholder={t("page.searchMovements")}
      filters={filters}
    />
  );
}

function StatementsTable({
  account,
  rows,
  filters,
}: {
  account: CashAccount;
  rows: Statement[];
  filters?: React.ReactNode;
}) {
  const t = useTranslations("dummy.cashAccounts.page");
  const format = useFormatter();
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const money = (value: Decimal) => formatMoney(value.toString(), account.currency);
  const columns: Column<Statement>[] = [
    {
      id: "period",
      header: t("cols.period"),
      frozen: true,
      cell: (s) => (
        <>
          <span className="whitespace-nowrap text-zinc-900 dark:text-white">
            {formatDay(s.periodStart)} – {formatDay(s.periodEnd)}
          </span>
          <span className="mt-0.5 block font-mono text-xs text-zinc-500 lg:hidden dark:text-zinc-400">
            {s.filename}
          </span>
        </>
      ),
    },
    {
      id: "file",
      header: t("cols.file"),
      hideBelow: "lg",
      cell: (s) => <span className="block max-w-56 truncate font-mono text-xs">{s.filename}</span>,
    },
    {
      id: "format",
      header: t("cols.format"),
      hideBelow: "xl",
      cell: (s) => t(`formats.${s.format}`),
    },
    {
      id: "opening",
      header: t("cols.opening"),
      align: "right",
      hideBelow: "xl",
      cell: (s) => <span className="tabular-nums">{money(s.opening)}</span>,
    },
    {
      id: "closing",
      header: t("cols.closing"),
      align: "right",
      cell: (s) => <span className="font-medium tabular-nums">{money(s.closing)}</span>,
    },
    {
      id: "matched",
      header: t("cols.matched"),
      align: "right",
      cell: (s) => (
        <span
          className={
            s.matched < s.lines
              ? "text-danger-700 dark:text-danger-400 tabular-nums"
              : "tabular-nums"
          }
        >
          {t("matchedOf", { matched: format.number(s.matched), lines: format.number(s.lines) })}
        </span>
      ),
    },
    {
      id: "uploaded",
      header: t("cols.uploaded"),
      hideBelow: "lg",
      cell: (s) => formatDay(s.uploadedAt),
    },
  ];
  return (
    <DataTable
      list={staticList(rows)}
      columns={columns}
      rowKey={(s) => s.id}
      empty={
        <EmptyState
          icon={ListBulletIcon}
          title={t("noStatements")}
          description={t("noStatementsBody")}
        />
      }
      filters={filters}
    />
  );
}

function ReconciliationsTable({
  account,
  rows,
  filters,
  formatDay,
}: {
  account: CashAccount;
  rows: Reconciliation[];
  filters?: React.ReactNode;
  formatDay: (date: string) => string;
}) {
  const t = useTranslations("dummy.cashAccounts.page");
  const formatMoney = useFormatMoney();
  const money = (value: Decimal) => formatMoney(value.toString(), account.currency);
  const status = (r: Reconciliation) => (
    <Badge tone={r.status === "completed" ? "success" : "brand"} dot>
      {t(`reconciliation.${r.status}`)}
    </Badge>
  );
  const columns: Column<Reconciliation>[] = [
    {
      id: "period",
      header: t("cols.period"),
      frozen: true,
      cell: (r) => (
        <>
          <span className="whitespace-nowrap text-zinc-900 dark:text-white">
            {formatDay(r.periodStart)} – {formatDay(r.periodEnd)}
          </span>
          <span className="mt-1 block lg:hidden">{status(r)}</span>
        </>
      ),
    },
    {
      id: "statement",
      header: t("cols.statementBalance"),
      align: "right",
      hideBelow: "md",
      cell: (r) => <span className="tabular-nums">{money(r.statementBalance)}</span>,
    },
    {
      id: "book",
      header: t("cols.bookBalance"),
      align: "right",
      hideBelow: "md",
      cell: (r) => <span className="tabular-nums">{money(r.bookBalance)}</span>,
    },
    {
      id: "difference",
      header: t("cols.difference"),
      align: "right",
      cell: (r) => (
        <span
          className={
            r.difference.isZero()
              ? "tabular-nums"
              : "text-danger-700 dark:text-danger-400 font-medium tabular-nums"
          }
        >
          {money(r.difference)}
        </span>
      ),
    },
    { id: "status", header: t("cols.status"), hideBelow: "lg", cell: status },
    {
      id: "completed",
      header: t("cols.completed"),
      hideBelow: "lg",
      cell: (r) => (r.completedAt ? formatDay(r.completedAt) : "—"),
    },
  ];
  return (
    <DataTable
      list={staticList(rows)}
      columns={columns}
      rowKey={(r) => r.id}
      empty={
        <EmptyState
          icon={ListBulletIcon}
          title={t("noReconciliations")}
          description={t("noReconciliationsBody")}
        />
      }
      filters={filters}
    />
  );
}

/** Payments that name this account but are not posted: they don't count toward the balance yet. */
function PendingCard({ account, rows }: { account: CashAccount; rows: PendingMovement[] }) {
  const t = useTranslations("dummy.cashAccounts");
  const ts = useTranslations("dummy");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const columns: Column<PendingMovement>[] = [
    {
      id: "number",
      header: t("page.cols.number"),
      frozen: true,
      cell: (row) => <DocNumber row={row} />,
    },
    { id: "date", header: t("page.cols.date"), cell: (row) => formatDay(row.date) },
    {
      id: "kind",
      header: t("page.cols.kind"),
      hideBelow: "lg",
      cell: (row) => t(`movement.${row.kind}`),
    },
    {
      id: "party",
      header: t("page.cols.party"),
      hideBelow: "md",
      cell: (row) => <Party row={row} />,
    },
    {
      id: "status",
      header: t("page.cols.status"),
      hideBelow: "lg",
      cell: (row) => (
        <Badge tone="neutral" dot>
          {ts(`statuses.${row.status}` as Parameters<typeof ts>[0])}
        </Badge>
      ),
    },
    {
      id: "amount",
      header: t("page.cols.amount"),
      align: "right",
      cell: (row) => (
        <span className="tabular-nums">{formatMoney(row.amount.toString(), account.currency)}</span>
      ),
    },
  ];
  return (
    <DocCard
      title={t("page.pendingTitle")}
      subtitle={t("page.pendingNote")}
      bodyClassName={tableCardBody}
    >
      <DataTable list={staticList(rows)} columns={columns} rowKey={(row) => row.key} empty={null} />
    </DocCard>
  );
}

/** The side panel: the account's details, its ledger account and its defaults. */
function AboutAccount({ account }: { account: CashAccount }) {
  const t = useTranslations("dummy.cashAccounts");
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const bank = BANKS.find((b) => b.name === account.bankName);
  const mono = (value: string) => (
    <span key={value} className="font-mono">
      {value || "—"}
    </span>
  );
  const details: [string, React.ReactNode][] =
    account.kind === "bank"
      ? [
          [t("fields.bank"), bank ? `${bank.full} (${bank.code})` : account.bankName],
          [t("fields.accountNumber"), mono(account.accountNumber)],
          [t("fields.holder"), account.holder || "—"],
          [t("fields.branch"), account.branch || "—"],
        ]
      : account.kind === "e_wallet"
        ? [
            [t("fields.provider"), account.provider],
            [t("fields.phone"), mono(account.phone)],
            [t("fields.walletHolder"), account.holder || "—"],
          ]
        : [[t("fields.custodian"), account.custodian || "—"]];

  return (
    <DocAside title={t("page.about")}>
      <DocAsideSection title={t("form.groups.account")}>
        <FactRows
          rows={[
            [t("fields.kind"), t(`kindNames.${account.kind}`)],
            ...details,
            [t("fields.currency"), account.currency],
          ]}
        />
      </DocAsideSection>
      <DocAsideSection title={t("form.groups.ledger")}>
        <FactRows
          rows={[
            [t("fields.ledger"), ledgerLabel(account.ledgerAccount)],
            [
              t("fields.openingBalance"),
              formatMoney(account.openingBalance || "0", account.currency),
            ],
            [t("fields.openingDate"), formatDay(account.openingDate)],
            [t("page.created"), formatDay(account.createdAt)],
          ]}
        />
      </DocAsideSection>
      <DocAsideSection title={t("form.groups.defaults")}>
        <FactRows
          rows={[
            [t("defaults.receiving"), account.defaultReceiving ? t("page.yes") : t("page.no")],
            [t("defaults.paying"), account.defaultPaying ? t("page.yes") : t("page.no")],
          ]}
        />
      </DocAsideSection>
      {account.notes && (
        <DocAsideSection title={t("fields.notes")}>
          <p className="text-[13px] whitespace-pre-line text-zinc-700 dark:text-zinc-300">
            {account.notes}
          </p>
        </DocAsideSection>
      )}
    </DocAside>
  );
}
