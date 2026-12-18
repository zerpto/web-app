"use client";

// The sample cash accounts as this visit has changed them: created, edited, archived and restored.
// Held in memory only, so a reload brings the samples back. No API.

import { useCallback, useSyncExternalStore } from "react";
import { type CashAccount, CASH_ACCOUNTS } from "./cash-accounts-data";

let accounts = CASH_ACCOUNTS;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function set(next: CashAccount[]) {
  accounts = next;
  listeners.forEach((listener) => listener());
}

export function useCashAccounts() {
  return useSyncExternalStore(
    subscribe,
    () => accounts,
    () => CASH_ACCOUNTS,
  );
}

export function useCashAccount(id: string) {
  return useCashAccounts().find((account) => account.id === id);
}

/**
 * Adds `account`, or replaces the one with its id. An account made a default takes the default
 * over from the one that had it: there is one of each.
 */
export function useSaveCashAccount() {
  return useCallback((account: CashAccount) => {
    const others = accounts
      .filter((other) => other.id !== account.id)
      .map((other) => ({
        ...other,
        defaultReceiving: account.defaultReceiving ? false : other.defaultReceiving,
        defaultPaying: account.defaultPaying ? false : other.defaultPaying,
      }));
    const exists = accounts.some((other) => other.id === account.id);
    set(
      exists
        ? accounts.map((other) =>
            other.id === account.id ? account : others.find((o) => o.id === other.id)!,
          )
        : [account, ...others],
    );
  }, []);
}

export function setCashAccountStatus(id: string, status: CashAccount["status"]) {
  set(accounts.map((account) => (account.id === id ? { ...account, status } : account)));
}
