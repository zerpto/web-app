import type { BankStatementLine, CashAccount } from "@zerpto/sdk";
export type { CashAccount, BankReconciliation, BankStatement, BankMatchTarget } from "@zerpto/sdk";
import { useMemo } from "react";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useAllRows } from "@/lib/api/use-cursor-list";

export type StatementLine = BankStatementLine;

export const CASH_ACCOUNT_KINDS: CashAccount["kind"][] = ["bank", "e_wallet", "cash"];

/** Last four digits only: "•••• 4821". */
export function maskAccountNumber(value: string) {
  const digits = value.replace(/\s/g, "");
  return digits.length <= 4 ? digits : `•••• ${digits.slice(-4)}`;
}

/** "BCA Operasional (•••• 7890)" for a bank-kind account, else just the name. */
export function cashAccountLabel(account: CashAccount) {
  return account.kind === "bank" && account.accountNumber
    ? `${account.name} (${maskAccountNumber(account.accountNumber)})`
    : account.name;
}

/** All cash accounts (a short list): bank, e-wallet or physical cash. */
export function useCashAccounts() {
  const list = useAllRows("/v1/cash/accounts");
  const byId = useMemo(
    () => new Map(list.rows.map((account) => [account.id, account])),
    [list.rows],
  );
  return { ...list, accounts: list.rows, byId };
}

export function useCashAccount(id: string) {
  return useApiQuery("/v1/cash/accounts/{id}", { id }, (request) =>
    sdk.cashAccounts.getCashAccount(request),
  );
}

export function useCashTransfer(id: string | undefined) {
  return useApiQuery(
    "/v1/cash/transfers/{id}",
    { id: id ?? "" },
    (request) => sdk.cashTransfers.getCashTransfer(request),
    { enabled: Boolean(id) },
  );
}

/** All credit cards (a short list), for pickers and labels. */
export function useCreditCards() {
  const list = useAllRows("/v1/credit-cards");
  const byId = useMemo(() => new Map(list.rows.map((card) => [card.id, card])), [list.rows]);
  return { ...list, cards: list.rows, byId };
}

export function useCreditCardPayment(id: string | undefined) {
  return useApiQuery(
    "/v1/credit-cards/payments/{id}",
    { id: id ?? "" },
    (request) => sdk.creditCardPayments.getCreditCardPayment(request),
    { enabled: Boolean(id) },
  );
}

/** Where the record behind a match or an unreconciled book item lives. */
export function matchHref(
  type: "ar_payment" | "ap_payment" | "journal_entry" | "expense",
  id: string,
) {
  const base = {
    ar_payment: "/sales/payments",
    ap_payment: "/purchases/payments",
    journal_entry: "/accounting/journal",
    expense: "/purchases/expenses",
  }[type];
  return `${base}/${encodeURIComponent(id)}`;
}
