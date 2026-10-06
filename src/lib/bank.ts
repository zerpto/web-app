import { useMemo } from "react";
import { $api } from "@/lib/api/query";
import type { components } from "@/lib/api/schema";
import { useAllRows } from "@/lib/api/use-cursor-list";

type S = components["schemas"];
export type BankAccount = S["BankAccount"];
export type BankReconciliation = S["BankReconciliation"];
export type StatementLine = S["BankStatementLine"];
export type BankStatement = S["BankStatement"];
export type BankMatchTarget = S["BankMatchTarget"];

/** Last four digits only: "•••• 4821". */
export function maskAccountNumber(value: string) {
  const digits = value.replace(/\s/g, "");
  return digits.length <= 4 ? digits : `•••• ${digits.slice(-4)}`;
}

/** All bank accounts (a short list). */
export function useBankAccounts() {
  const list = useAllRows("/v1/bank/accounts");
  const byId = useMemo(() => new Map(list.rows.map((account) => [account.id, account])), [list.rows]);
  return { ...list, accounts: list.rows, byId };
}

export function useBankAccount(id: string) {
  return $api.useQuery("get", "/v1/bank/accounts/{id}", { params: { path: { id } } });
}

/** Where the record behind a match or an unreconciled book item lives. */
export function matchHref(type: "ar_payment" | "ap_payment" | "journal_entry", id: string) {
  const base = { ar_payment: "/sales/payments", ap_payment: "/purchases/payments", journal_entry: "/accounting/journal" }[type];
  return `${base}/${encodeURIComponent(id)}`;
}
