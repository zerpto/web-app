// The company's own cash accounts: bank accounts, e-wallets and physical cash (the accounting
// service's `CashAccount`, plus the fields the mockup adds: holder, branch, provider, phone,
// custodian, notes, opening balance and the two defaults). The one list every dummy page takes
// "our" account from: the vendor payment's "paid from" and the customer payment's "paid into".
//
// It imports no documents, so the document data can import it. The money that moved through each
// account, its statements and reconciliations are worked out in `cash-movements-data.ts`.

import { PATH } from "./dummy-data";

export const CASH_ACCOUNTS_PATH = `${PATH}/accounting/cash-accounts`;
export const cashAccountHref = (id: string) => `${CASH_ACCOUNTS_PATH}/${encodeURIComponent(id)}`;

export const CASH_KINDS = ["bank", "e_wallet", "cash"] as const;
export type CashKind = (typeof CASH_KINDS)[number];

export type CashAccount = {
  id: string;
  kind: CashKind;
  name: string;
  /** Bank: the bank's short name, as on a vendor's bank accounts ("BCA"). */
  bankName: string;
  accountNumber: string;
  /** Bank: the name the account is held in. Not in the contract. */
  holder: string;
  /** Bank: the branch that keeps it. Not in the contract. */
  branch: string;
  /** E-wallet: OVO, GoPay… Not in the contract. */
  provider: string;
  /** E-wallet: the phone number it is registered to. Not in the contract. */
  phone: string;
  /** Cash: who holds it. Not in the contract. */
  custodian: string;
  currency: string;
  /** Code of the ledger account it keeps its balance in (`gl_account_id`). */
  ledgerAccount: string;
  status: "active" | "archived";
  /** New customer payments start with this account. Not in the contract. */
  defaultReceiving: boolean;
  /** New vendor payments start with this account. Not in the contract. */
  defaultPaying: boolean;
  notes: string;
  /** The balance the books start from, on `openingDate`. Not in the contract. */
  openingBalance: string;
  openingDate: string;
  createdAt: string;
  archivedAt?: string;
};

/** The name every bank account is held in. */
export const OUR_COMPANY = "PT Cahaya Teknik Mandiri";

const blank = {
  bankName: "",
  accountNumber: "",
  holder: "",
  branch: "",
  provider: "",
  phone: "",
  custodian: "",
  defaultReceiving: false,
  defaultPaying: false,
  notes: "",
};

export const CASH_ACCOUNTS: CashAccount[] = [
  {
    ...blank,
    id: "bca",
    kind: "bank",
    name: "BCA Operasional",
    bankName: "BCA",
    accountNumber: "123-456-7890",
    holder: OUR_COMPANY,
    branch: "KCU Cikarang",
    currency: "IDR",
    ledgerAccount: "1-1210",
    status: "active",
    defaultReceiving: true,
    defaultPaying: true,
    notes: "Main account: most customers pay in here and most vendors are paid from it.",
    openingBalance: "185000000",
    openingDate: "2026-01-01",
    createdAt: "2025-12-20",
  },
  {
    ...blank,
    id: "mandiri",
    kind: "bank",
    name: "Mandiri Operasional 2",
    bankName: "Mandiri",
    accountNumber: "137-00-1234567-8",
    holder: OUR_COMPANY,
    branch: "KC Bekasi Jababeka",
    currency: "IDR",
    ledgerAccount: "1-1220",
    status: "active",
    notes: "Customers who bank with Mandiri pay in here; giro payments clear here too.",
    openingBalance: "64000000",
    openingDate: "2026-01-01",
    createdAt: "2025-12-20",
  },
  {
    ...blank,
    id: "petty-cash",
    kind: "cash",
    name: "Kas kecil",
    custodian: "Sari Wulandari",
    currency: "IDR",
    ledgerAccount: "1-1110",
    status: "active",
    notes:
      "Topped up from BCA on the first working day of each month. Receipts go to finance on Fridays.",
    openingBalance: "1500000",
    openingDate: "2026-01-01",
    createdAt: "2025-12-20",
  },
  {
    ...blank,
    id: "ovo",
    kind: "e_wallet",
    name: "OVO Operasional",
    provider: "OVO",
    phone: "0812-1000-2233",
    holder: "Lina Marlina",
    currency: "IDR",
    ledgerAccount: "1-1310",
    status: "active",
    notes: "For couriers, parking and ride-hailing. Topped up from BCA each month.",
    openingBalance: "250000",
    openingDate: "2026-01-01",
    createdAt: "2025-12-20",
  },
  {
    ...blank,
    id: "bca-usd",
    kind: "bank",
    name: "BCA USD",
    bankName: "BCA",
    accountNumber: "123-789-0001",
    holder: OUR_COMPANY,
    branch: "KCU Cikarang",
    currency: "USD",
    ledgerAccount: "1-1230",
    status: "active",
    notes: "For imported spare parts paid in dollars.",
    openingBalance: "12500.00",
    openingDate: "2026-01-01",
    createdAt: "2025-12-20",
  },
  {
    ...blank,
    id: "bri-payroll",
    kind: "bank",
    name: "BRI Payroll",
    bankName: "BRI",
    accountNumber: "0345-01-000123-30-5",
    holder: OUR_COMPANY,
    branch: "KCP Lippo Cikarang",
    currency: "IDR",
    ledgerAccount: "1-1240",
    status: "active",
    notes: "Opened for salaries from January. Nothing has moved through it yet.",
    openingBalance: "0",
    openingDate: "2026-12-09",
    createdAt: "2026-12-09",
  },
  {
    ...blank,
    id: "bni",
    kind: "bank",
    name: "BNI Lama",
    bankName: "BNI",
    accountNumber: "0123-456-789",
    holder: OUR_COMPANY,
    branch: "KC Bekasi",
    currency: "IDR",
    ledgerAccount: "1-1250",
    status: "archived",
    notes: "Closed at the bank on 30 June 2026; the balance went to BCA Operasional.",
    openingBalance: "8000000",
    openingDate: "2026-01-01",
    createdAt: "2025-12-20",
    archivedAt: "2026-06-30",
  },
];

export const CASH_ACCOUNT_BY_ID = new Map(CASH_ACCOUNTS.map((a) => [a.id, a]));

/** How an account reads in a picker: its name, and the number when it has one. */
export function cashAccountLabel(account: CashAccount) {
  const number = account.kind === "bank" ? account.accountNumber : account.phone;
  return number ? `${account.name} · ${number}` : account.name;
}

/** The account with this number (a payment's "from" account names it by number). */
export const cashAccountByNumber = (number: string) =>
  CASH_ACCOUNTS.find((a) => a.accountNumber === number);

const inRupiah = (a: CashAccount) => a.status === "active" && a.currency === "IDR";

/** Where customers pay in: active rupiah bank accounts and e-wallets, the default first. */
export const receivingAccounts = () =>
  CASH_ACCOUNTS.filter((a) => inRupiah(a) && a.kind !== "cash")
    .sort((a, b) => Number(b.defaultReceiving) - Number(a.defaultReceiving))
    .map((a) => ({ id: a.id, label: cashAccountLabel(a) }));

/** What vendors are paid from: every active rupiah account, the default first. */
export const payingAccounts = () =>
  CASH_ACCOUNTS.filter(inRupiah)
    .sort((a, b) => Number(b.defaultPaying) - Number(a.defaultPaying))
    .map((a) => ({ id: a.id, label: cashAccountLabel(a), cash: a.kind === "cash" }));

// ---- What the form picks from ----

/** Indonesian banks with their clearing code, for the bank picker. */
export const BANKS = [
  { name: "BCA", full: "Bank Central Asia", code: "014" },
  { name: "Mandiri", full: "Bank Mandiri", code: "008" },
  { name: "BNI", full: "Bank Negara Indonesia", code: "009" },
  { name: "BRI", full: "Bank Rakyat Indonesia", code: "002" },
  { name: "BSI", full: "Bank Syariah Indonesia", code: "451" },
  { name: "CIMB Niaga", full: "Bank CIMB Niaga", code: "022" },
  { name: "Permata", full: "Bank Permata", code: "013" },
  { name: "Danamon", full: "Bank Danamon", code: "011" },
  { name: "BTN", full: "Bank Tabungan Negara", code: "200" },
  { name: "OCBC", full: "Bank OCBC NISP", code: "028" },
  { name: "DBS", full: "Bank DBS Indonesia", code: "046" },
  { name: "Jago", full: "Bank Jago", code: "542" },
];

export const E_WALLETS = ["OVO", "GoPay", "DANA", "ShopeePay", "LinkAja"];

/** The asset accounts in the chart of accounts a cash account can keep its balance in. */
export const LEDGER_ACCOUNTS = [
  { code: "1-1110", name: "Kas kecil", currency: "IDR" },
  { code: "1-1120", name: "Kas besar", currency: "IDR" },
  { code: "1-1210", name: "Bank BCA Operasional", currency: "IDR" },
  { code: "1-1220", name: "Bank Mandiri Operasional 2", currency: "IDR" },
  { code: "1-1230", name: "Bank BCA USD", currency: "USD" },
  { code: "1-1240", name: "Bank BRI Payroll", currency: "IDR" },
  { code: "1-1250", name: "Bank BNI", currency: "IDR" },
  { code: "1-1260", name: "Bank lainnya", currency: "IDR" },
  { code: "1-1270", name: "Bank DBS SGD", currency: "SGD" },
  { code: "1-1310", name: "E-wallet OVO", currency: "IDR" },
  { code: "1-1320", name: "E-wallet GoPay", currency: "IDR" },
];

export const LEDGER_BY_CODE = new Map(LEDGER_ACCOUNTS.map((a) => [a.code, a]));

/** "1-1210 · Bank BCA Operasional". */
export const ledgerLabel = (code: string) => {
  const ledger = LEDGER_BY_CODE.get(code);
  return ledger ? `${ledger.code} · ${ledger.name}` : code;
};
