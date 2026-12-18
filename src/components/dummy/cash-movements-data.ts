// The money that moved through each cash account, its bank statements and reconciliations, all
// worked out from the same sample records the other dummy pages show:
//
// - December, this month, is one row per record: the posted customer payments (the account each
//   names), the posted vendor payments (by the number of their "from" account), and a few transfers
//   and expenses written here. Drafts and payments waiting for approval are kept apart: they don't
//   count toward any balance yet.
// - January to November are one total per month and kind, made up so that the customer receipts
//   and vendor payments of all accounts add up to what the dashboard showed before it read them
//   from here: customer receipts per month (`monthlyOf`) and the vendor's payments per month
//   (`VENDOR_MONTHLY`), split between BCA and Mandiri.
//
// A balance is the account's opening balance plus everything after it. Money is `Decimal`.

import Decimal from "decimal.js";
import {
  type CashAccount,
  CASH_ACCOUNT_BY_ID,
  CASH_ACCOUNTS,
  cashAccountByNumber,
} from "./cash-accounts-data";
import {
  type Doc,
  PAYMENT_DETAILS,
  POSTED_DOCS,
  UNPOSTED_DOCS,
  VENDOR,
  docHref,
} from "./dummy-data";
import { monthlyOf } from "./sales/customer-figures";
import {
  CUSTOMER_BY_CODE,
  CUSTOMERS,
  SALES_DOCS,
  type SalesDoc,
  TODAY,
  salesHref,
  totalOf,
} from "./sales/sales-data";
import { VENDOR_MONTHLY } from "./vendor-data";
import { VENDOR_BY_CODE } from "./vendor-records-data";

export { TODAY };

const YEAR = TODAY.slice(0, 4);
export const THIS_MONTH = TODAY.slice(0, 7);
export const MONTHS = Array.from(
  { length: 12 },
  (_, i) => `${YEAR}-${String(i + 1).padStart(2, "0")}`,
);
const PAST_MONTHS = MONTHS.filter((month) => month < THIS_MONTH);

const sum = (values: Decimal[]) => values.reduce((a, b) => a.plus(b), new Decimal(0));

export type MovementKind =
  | "customerPayment"
  | "vendorPayment"
  | "transferIn"
  | "transferOut"
  | "transferFee"
  | "expense"
  | "bankFee"
  | "interest";

export type Movement = {
  key: string;
  account: string;
  date: string;
  kind: MovementKind;
  /** Signed: money in is positive, money out negative. */
  amount: Decimal;
  /** The record's number, when it has one. */
  number?: string;
  /** The record's page, when the dummy has one. */
  href?: string;
  /** Who paid or was paid, or what the money was for. Empty for a transfer. */
  party: string;
  /** A transfer's other account. */
  otherAccount?: string;
};

/** A payment not posted yet, with its status (`draft`, `pendingApproval`). */
export type PendingMovement = Movement & { status: string };

// ---- January to November: one total per month and kind ----

type MonthFlow = { account: string; month: string; kind: MovementKind; amount: Decimal };

/** `total` split in two: `share` of it (whole rupiah) and the rest, so the parts add up exactly. */
function split(total: Decimal, share: number) {
  const part = total.times(share).toDecimalPlaces(0);
  return [part, total.minus(part)] as const;
}

function history(): MonthFlow[] {
  const flows: MonthFlow[] = [];
  const add = (account: string, month: string, kind: MovementKind, amount: Decimal.Value) =>
    flows.push({ account, month, kind, amount: new Decimal(amount) });
  const received = CUSTOMERS.filter((c) => c.status === "active").map((c) => monthlyOf(c.code));

  PAST_MONTHS.forEach((month, i) => {
    const moneyIn = sum(
      received.map((months) => new Decimal(months[i]?.received ?? 0).toDecimalPlaces(0)),
    );
    const [bcaIn, mandiriIn] = split(moneyIn, 0.7);
    add("bca", month, "customerPayment", bcaIn);
    add("mandiri", month, "customerPayment", mandiriIn);

    const moneyOut = new Decimal(VENDOR_MONTHLY[i]?.paid ?? 0);
    const [bcaOut, mandiriOut] = split(moneyOut, 0.8);
    add("bca", month, "vendorPayment", bcaOut.negated());
    add("mandiri", month, "vendorPayment", mandiriOut.negated());

    // The monthly top-ups, and what they were spent on.
    add("bca", month, "transferOut", -3_000_000);
    add("petty-cash", month, "transferIn", 3_000_000);
    add("petty-cash", month, "expense", -2_950_000);
    add("bca", month, "transferOut", -500_000);
    add("ovo", month, "transferIn", 500_000);
    add("ovo", month, "transferFee", -2_500);
    add("ovo", month, "expense", -480_000);

    add("bca", month, "bankFee", -15_000);
    add("mandiri", month, "bankFee", -12_500);
    add("bca-usd", month, "interest", "4.17");
    add("bca-usd", month, "bankFee", "-5.00");
    if (month <= `${YEAR}-06`) add("bni", month, "bankFee", -10_000);
  });

  // BNI was closed at the end of June: what was left went to BCA.
  const bni = CASH_ACCOUNT_BY_ID.get("bni")!;
  const left = sum(flows.filter((f) => f.account === "bni").map((f) => f.amount)).plus(
    bni.openingBalance,
  );
  add("bni", `${YEAR}-06`, "transferOut", left.negated());
  add("bca", `${YEAR}-06`, "transferIn", left);
  return flows;
}

const HISTORY = history();

// ---- December: one row per record ----

const vendorName = (doc: Doc) => {
  const code = doc.vendor ?? VENDOR.code;
  return VENDOR_BY_CODE.get(code)?.name ?? code;
};
const customerName = (doc: SalesDoc) => CUSTOMER_BY_CODE.get(doc.customer)?.name ?? doc.customer;
/** The account a vendor payment left from, by the number on it. */
const paidFrom = (doc: Doc) =>
  cashAccountByNumber(PAYMENT_DETAILS[doc.id]?.fromAccount.number ?? "")?.id;

const thisMonth = (date: string) => date.startsWith(THIS_MONTH);

function vendorMovement(doc: Doc): Movement[] {
  const account = paidFrom(doc);
  if (!account) return [];
  return [
    {
      key: doc.id,
      account,
      date: doc.date,
      kind: "vendorPayment",
      amount: new Decimal(doc.amount).negated(),
      number: doc.id,
      href: docHref(doc),
      party: vendorName(doc),
    },
  ];
}

function customerMovement(doc: SalesDoc): Movement[] {
  if (!doc.account) return [];
  return [
    {
      key: doc.id,
      account: doc.account,
      date: doc.date,
      kind: "customerPayment",
      amount: totalOf(doc),
      number: doc.id,
      href: salesHref(doc),
      party: customerName(doc),
    },
  ];
}

/** A transfer between two of our accounts; a fee is taken from what arrives. */
function transfer(
  number: string,
  date: string,
  from: string,
  to: string,
  amount: number,
  fee = 0,
): Movement[] {
  const rows: Movement[] = [
    {
      key: `${number}-out`,
      account: from,
      date,
      kind: "transferOut",
      amount: new Decimal(-amount),
      number,
      party: "",
      otherAccount: to,
    },
    {
      key: `${number}-in`,
      account: to,
      date,
      kind: "transferIn",
      amount: new Decimal(amount),
      number,
      party: "",
      otherAccount: from,
    },
  ];
  if (fee) {
    rows.push({
      key: `${number}-fee`,
      account: to,
      date,
      kind: "transferFee",
      amount: new Decimal(-fee),
      number,
      party: "",
      otherAccount: from,
    });
  }
  return rows;
}

const expense = (
  number: string,
  date: string,
  account: string,
  amount: number,
  what: string,
): Movement => ({
  key: number,
  account,
  date,
  kind: "expense",
  amount: new Decimal(-amount),
  number,
  party: what,
});

const DECEMBER: Movement[] = [
  ...SALES_DOCS.filter(
    (doc) => doc.stage === "payment" && !doc.draft && thisMonth(doc.date),
  ).flatMap(customerMovement),
  ...POSTED_DOCS.filter((doc) => doc.stage === "payment" && thisMonth(doc.date)).flatMap(
    vendorMovement,
  ),
  ...transfer("TRF-2026-0141", `${THIS_MONTH}-01`, "bca", "petty-cash", 3_000_000),
  ...transfer("TRF-2026-0142", `${THIS_MONTH}-02`, "bca", "ovo", 500_000, 2_500),
  expense("EXP-2026-0388", `${THIS_MONTH}-03`, "petty-cash", 350_000, "Fuel for the delivery van"),
  expense("EXP-2026-0391", `${THIS_MONTH}-04`, "ovo", 86_000, "Courier for signed contracts"),
  expense("EXP-2026-0393", `${THIS_MONTH}-05`, "petty-cash", 425_000, "Snacks, vendor review"),
  expense("EXP-2026-0398", `${THIS_MONTH}-08`, "ovo", 24_000, "Parking, Bekasi office"),
  expense("EXP-2026-0402", `${THIS_MONTH}-09`, "petty-cash", 180_000, "Toll and parking"),
];

const PENDING: PendingMovement[] = [
  ...UNPOSTED_DOCS.filter((doc) => doc.stage === "payment").flatMap((doc) =>
    vendorMovement(doc).map((m) => ({ ...m, status: doc.status })),
  ),
  ...SALES_DOCS.filter((doc) => doc.stage === "payment" && doc.draft).flatMap((doc) =>
    customerMovement(doc).map((m) => ({ ...m, status: "draft" })),
  ),
];

// ---- Balances and figures ----

/** The last day of a month: "2026-11-30". */
function monthEnd(month: string) {
  const [y, m] = month.split("-").map(Number);
  return `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`;
}

/** The balance after everything posted on or before `date`. */
export function balanceAt(account: CashAccount, date: string) {
  const past = HISTORY.filter((f) => f.account === account.id && monthEnd(f.month) <= date);
  const recent = DECEMBER.filter((m) => m.account === account.id && m.date <= date);
  return sum([...past, ...recent].map((m) => m.amount)).plus(account.openingBalance || 0);
}

/**
 * The balance at the end of each month this year (this month: today), for the trend lines. The
 * same sum as `balanceAt`; a past date's balance is `GET /v1/accounting/reports/cash-balances`.
 */
export const monthlyBalancesOf = (account: CashAccount) =>
  MONTHS.map((month) => ({
    month,
    balance: balanceAt(account, month === THIS_MONTH ? TODAY : monthEnd(month)),
  }));

/** The balance now: what `GET /v1/cash/accounts/{id}` returns as `balance`. */
export const balanceOf = (account: CashAccount) => balanceAt(account, TODAY);

/** The balance this month's movements start from. */
export const broughtForward = (account: CashAccount) =>
  PAST_MONTHS.length
    ? balanceAt(account, monthEnd(PAST_MONTHS.at(-1)!))
    : new Decimal(account.openingBalance || 0);

/** This month's movements, newest first, each with the balance after it. */
export function movementsOf(account: CashAccount) {
  let running = broughtForward(account);
  return DECEMBER.filter((m) => m.account === account.id)
    .map((m, index) => ({ m, index }))
    .sort((a, b) => a.m.date.localeCompare(b.m.date) || a.index - b.index)
    .map(({ m }) => {
      running = running.plus(m.amount);
      return { ...m, balance: running };
    })
    .reverse();
}

export type MovementRow = ReturnType<typeof movementsOf>[number];

/** Payments that name this account but are not posted yet. */
export const pendingOf = (id: string) => PENDING.filter((m) => m.account === id);

/** Money in and out per month this year, transfers and fees included. */
export function monthlyFlowsOf(id: string) {
  return MONTHS.map((month) => {
    const amounts = [
      ...HISTORY.filter((f) => f.account === id && f.month === month),
      ...DECEMBER.filter((m) => m.account === id && m.date.startsWith(month)),
    ].map((m) => m.amount);
    return {
      month,
      moneyIn: sum(amounts.filter((a) => a.isPositive())),
      moneyOut: sum(amounts.filter((a) => a.isNegative())).negated(),
    };
  });
}

/**
 * What came in from customers and went out to vendors per month, over every rupiah account:
 * the dashboard's cash chart. Transfers between our own accounts are left out.
 */
export function cashFlowByMonth() {
  const rupiah = new Set(CASH_ACCOUNTS.filter((a) => a.currency === "IDR").map((a) => a.id));
  return MONTHS.map((month) => {
    const rows = [
      ...HISTORY.filter((f) => f.month === month),
      ...DECEMBER.filter((m) => m.date.startsWith(month)),
    ].filter((m) => rupiah.has(m.account));
    const of = (kind: MovementKind) =>
      sum(rows.filter((m) => m.kind === kind).map((m) => m.amount.abs()));
    return {
      month,
      moneyIn: of("customerPayment").toNumber(),
      moneyOut: of("vendorPayment").toNumber(),
    };
  });
}

// ---- Statements and reconciliations (bank accounts only) ----

export type Statement = {
  id: string;
  account: string;
  filename: string;
  format: "csv" | "mt940";
  periodStart: string;
  periodEnd: string;
  opening: Decimal;
  closing: Decimal;
  lines: number;
  matched: number;
  uploadedAt: string;
};

export type Reconciliation = {
  id: string;
  account: string;
  periodStart: string;
  periodEnd: string;
  statementBalance: Decimal;
  bookBalance: Decimal;
  /** Statement balance minus book balance. */
  difference: Decimal;
  status: "in_progress" | "completed";
  completedAt?: string;
};

/** A bank fee on the BCA statement that is not in the books yet: the one unmatched line. */
const BCA_UNBOOKED_FEE = new Decimal(-15_000);
const BCA_STATEMENT_END = `${THIS_MONTH}-10`;

const at = (id: string, date: string) => balanceAt(CASH_ACCOUNT_BY_ID.get(id)!, date);

function statement(
  id: string,
  account: string,
  filename: string,
  format: Statement["format"],
  month: string,
  lines: number,
  matched: number,
  uploadedAt: string,
): Statement {
  const previous = MONTHS[MONTHS.indexOf(month) - 1];
  return {
    id,
    account,
    filename,
    format,
    periodStart: `${month}-01`,
    periodEnd: monthEnd(month),
    opening: previous ? at(account, monthEnd(previous)) : new Decimal(0),
    closing: at(account, monthEnd(month)),
    lines,
    matched,
    uploadedAt,
  };
}

const bcaDecemberLines = DECEMBER.filter(
  (m) => m.account === "bca" && m.date <= BCA_STATEMENT_END,
).length;

export const STATEMENTS: Statement[] = [
  statement(
    "BST-2026-0101",
    "bca",
    "bca-mutasi-2026-10.csv",
    "csv",
    `${YEAR}-10`,
    61,
    61,
    "2026-11-02",
  ),
  statement(
    "BST-2026-0112",
    "bca",
    "bca-mutasi-2026-11.csv",
    "csv",
    `${YEAR}-11`,
    58,
    58,
    "2026-12-01",
  ),
  {
    id: "BST-2026-0118",
    account: "bca",
    filename: "bca-mutasi-2026-12-10.csv",
    format: "csv",
    periodStart: `${THIS_MONTH}-01`,
    periodEnd: BCA_STATEMENT_END,
    opening: at("bca", monthEnd(`${YEAR}-11`)),
    closing: at("bca", BCA_STATEMENT_END).plus(BCA_UNBOOKED_FEE),
    lines: bcaDecemberLines + 1,
    matched: bcaDecemberLines,
    uploadedAt: "2026-12-11",
  },
  statement(
    "BST-2026-0102",
    "mandiri",
    "mandiri-mcm-2026-10.csv",
    "csv",
    `${YEAR}-10`,
    37,
    37,
    "2026-11-03",
  ),
  statement(
    "BST-2026-0114",
    "mandiri",
    "mandiri-mcm-2026-11.csv",
    "csv",
    `${YEAR}-11`,
    41,
    38,
    "2026-12-02",
  ),
  statement(
    "BST-2026-0115",
    "bca-usd",
    "bca-usd-2026-11.sta",
    "mt940",
    `${YEAR}-11`,
    2,
    2,
    "2026-12-02",
  ),
  statement(
    "BST-2026-0061",
    "bni",
    "bni-rekening-2026-06.csv",
    "csv",
    `${YEAR}-06`,
    4,
    4,
    "2026-07-01",
  ),
];

function completed(id: string, statementId: string, completedAt: string): Reconciliation {
  const s = STATEMENTS.find((x) => x.id === statementId)!;
  return {
    id,
    account: s.account,
    periodStart: s.periodStart,
    periodEnd: s.periodEnd,
    statementBalance: s.closing,
    bookBalance: s.closing,
    difference: new Decimal(0),
    status: "completed",
    completedAt,
  };
}

const bcaOpen = STATEMENTS.find((s) => s.id === "BST-2026-0118")!;

export const RECONCILIATIONS: Reconciliation[] = [
  completed("BRC-2026-0041", "BST-2026-0101", "2026-11-03"),
  completed("BRC-2026-0046", "BST-2026-0112", "2026-12-02"),
  {
    id: "BRC-2026-0049",
    account: "bca",
    periodStart: bcaOpen.periodStart,
    periodEnd: bcaOpen.periodEnd,
    statementBalance: bcaOpen.closing,
    bookBalance: at("bca", BCA_STATEMENT_END),
    difference: BCA_UNBOOKED_FEE,
    status: "in_progress",
  },
  completed("BRC-2026-0042", "BST-2026-0102", "2026-11-04"),
  completed("BRC-2026-0047", "BST-2026-0115", "2026-12-03"),
  completed("BRC-2026-0021", "BST-2026-0061", "2026-07-02"),
];

const newestFirst = <T extends { periodEnd: string }>(rows: T[]) =>
  [...rows].sort((a, b) => b.periodEnd.localeCompare(a.periodEnd));

export const statementsOf = (id: string) => newestFirst(STATEMENTS.filter((s) => s.account === id));
export const reconciliationsOf = (id: string) =>
  newestFirst(RECONCILIATIONS.filter((r) => r.account === id));

/** Statement lines not matched to a payment or entry yet. */
export const unmatchedLinesOf = (id: string) =>
  STATEMENTS.filter((s) => s.account === id).reduce((n, s) => n + s.lines - s.matched, 0);

/** The reconciliation still open: the account can't be archived while there is one. */
export const openReconciliationOf = (id: string) =>
  RECONCILIATIONS.find((r) => r.account === id && r.status === "in_progress");

/** The end of the last completed reconciliation. */
export const lastReconciledOf = (id: string) =>
  reconciliationsOf(id).find((r) => r.status === "completed")?.periodEnd;

/** The statement a line count belongs to, newest first, for the "unmatched" alert. */
export const statementWithUnmatched = (id: string) =>
  statementsOf(id).find((s) => s.lines > s.matched);
