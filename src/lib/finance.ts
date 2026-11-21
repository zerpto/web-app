import type { Account, ApInvoice, ApPayment, ArInvoice, ArPayment, TaxRate } from "@zerpto/sdk";
export type { Account, TaxRate } from "@zerpto/sdk";
import Decimal from "decimal.js";
import { useMemo } from "react";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useAllRows } from "@/lib/api/use-cursor-list";
import { dayKey, ratePercent } from "@/lib/format";
import { DEFAULT_TIMEZONE } from "@/lib/use-intl-options";

export type InvoiceStatus = ArInvoice["status"];
export type AnyInvoice = ArInvoice | ApInvoice;
export type AnyPayment = ArPayment | ApPayment;

export type DocKind = "ar" | "ap";

/** Everything that differs between sales (AR) and purchases (AP) documents. */
export const DOCS = {
  ar: {
    invoicesHref: "/sales/invoices",
    paymentsHref: "/sales/payments",
    partiesHref: "/sales/customers",
    invoicesPath: "/v1/ar/invoices",
    paymentsPath: "/v1/ar/payments",
    partyPath: "/v1/customers",
    partyParam: "customer",
    lineAccountType: "revenue",
  },
  ap: {
    invoicesHref: "/purchases/bills",
    paymentsHref: "/purchases/payments",
    partiesHref: "/purchases/vendors",
    invoicesPath: "/v1/ap/invoices",
    paymentsPath: "/v1/ap/payments",
    partyPath: "/v1/vendors",
    partyParam: "vendor",
    lineAccountType: "expense",
  },
} as const;

export function partyIdOf(doc: AnyInvoice | AnyPayment) {
  return "customerId" in doc ? doc.customerId : doc.vendorId;
}

/** The tenant's base currency (new documents default to it); IDR until the tenant loads. */
export function useBaseCurrency() {
  const { data } = useApiQuery("/v1/master/tenant", {}, () => sdk.tenants.getTenant(), {
    staleTime: 5 * 60_000,
  });
  return data?.baseCurrency ?? "IDR";
}

/**
 * The tenant's timezone, where date-time inputs are typed and shown. `loaded` is false until the
 * tenant arrives (forms wait for it, so a default "now" never uses the fallback zone).
 */
export function useTenantTimezone() {
  const { data } = useApiQuery("/v1/master/tenant", {}, () => sdk.tenants.getTenant(), {
    staleTime: 5 * 60_000,
  });
  return { timeZone: data?.timezone ?? DEFAULT_TIMEZONE, loaded: Boolean(data) };
}

/** The whole chart of accounts (small, so loaded in full and cached). */
export function useAccounts() {
  const list = useAllRows("/v1/accounts");
  const byId = useMemo(
    () => new Map(list.rows.map((account) => [account.id, account])),
    [list.rows],
  );
  return { ...list, accounts: list.rows, byId };
}

export function useTaxRates() {
  const list = useAllRows("/v1/tax-rates");
  const byId = useMemo(() => new Map(list.rows.map((rate) => [rate.id, rate])), [list.rows]);
  return { ...list, taxRates: list.rows, byId };
}

export function accountLabel(account: Pick<Account, "code" | "name">) {
  return `${account.code} · ${account.name}`;
}

/** Combobox options from accounts: active, optionally postable-only and/or of given types. */
export function accountOptions(
  accounts: Account[],
  { types, postableOnly = true }: { types?: Account["type"][]; postableOnly?: boolean } = {},
) {
  return accounts
    .filter(
      (account) =>
        account.status === "active" &&
        (!postableOnly || account.isPostable) &&
        (!types || types.includes(account.type)),
    )
    .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
    .map((account) => ({
      value: account.id,
      label: accountLabel(account),
      description: account.description ?? undefined,
    }));
}

export type LineDraft = {
  quantity: string;
  unitPrice: string;
  taxRateId: string;
};

/** Safe decimal parse for form text: invalid or empty input counts as 0. */
export function dec(value: string | number | undefined | null) {
  try {
    const parsed = new Decimal(
      String(value ?? "")
        .replace(/\s/g, "")
        .replace(",", "."),
    );
    return parsed.isFinite() ? parsed : new Decimal(0);
  } catch {
    return new Decimal(0);
  }
}

/** Client-side preview of document totals; the API computes the real ones when saving. */
export function previewTotals(lines: LineDraft[], taxRates: Map<string, TaxRate>) {
  let subtotal = new Decimal(0);
  let tax = new Decimal(0);
  for (const line of lines) {
    const base = dec(line.quantity).times(dec(line.unitPrice));
    subtotal = subtotal.plus(base);
    const rate = line.taxRateId ? taxRates.get(line.taxRateId) : undefined;
    if (rate) tax = tax.plus(base.times(ratePercent(rate.rate)).div(100));
  }
  const round = (value: Decimal) => value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  return { subtotal: round(subtotal), tax: round(tax), total: round(subtotal.plus(tax)) };
}

/** `Decimal` → the plain decimal string the API expects ("1500000.00"). */
export function toApiDecimal(value: Decimal | string | number) {
  return new Decimal(value).toFixed(2);
}

export function isOverdue(
  invoice: Pick<AnyInvoice, "status" | "dueDate" | "amountDue">,
  today: string,
) {
  return (
    (invoice.status === "posted" || invoice.status === "partially_paid") &&
    dayKey(invoice.dueDate) < today &&
    dec(invoice.amountDue).gt(0)
  );
}

/** "PPN 11%" stays as is; a name without the rate gets it appended: "Service tax (5%)". */
export function taxLabel(rate: Pick<TaxRate, "name" | "rate">) {
  const pct = ratePercent(rate.rate).toString();
  return rate.name.includes(`${pct}%`) ? rate.name : `${rate.name} (${pct}%)`;
}
