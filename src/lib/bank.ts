import type { BankStatementLine } from "@zerpto/sdk";
export type { BankAccount, BankReconciliation, BankStatement, BankMatchTarget } from "@zerpto/sdk";
import { useMemo } from "react";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useAllRows } from "@/lib/api/use-cursor-list";

export type StatementLine = BankStatementLine;

/** Last four digits only: "•••• 4821". */
export function maskAccountNumber(value: string) {
  const digits = value.replace(/\s/g, "");
  return digits.length <= 4 ? digits : `•••• ${digits.slice(-4)}`;
}

/** All bank accounts (a short list). */
export function useBankAccounts() {
  const list = useAllRows("/v1/bank/accounts");
  const byId = useMemo(
    () => new Map(list.rows.map((account) => [account.id, account])),
    [list.rows],
  );
  return { ...list, accounts: list.rows, byId };
}

export function useBankAccount(id: string) {
  return useApiQuery("/v1/bank/accounts/{id}", { id }, (request) =>
    sdk.bankAccounts.getBankAccount(request),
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
