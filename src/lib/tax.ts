import { useMemo } from "react";
import { $api } from "@/lib/api/query";
import type { components } from "@/lib/api/schema";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useTaxRates } from "@/lib/finance";

export type TaxInvoice = components["schemas"]["TaxInvoice"];
export type TaxInvoiceStatus = TaxInvoice["status"];
export const TAX_INVOICE_STATUSES: TaxInvoiceStatus[] = ["pending", "exported", "issued", "cancelled"];

/** The tenant's tax profile (PKP status, NPWP, default rates). */
export function useTaxSettings() {
  return $api.useQuery("get", "/v1/tax/settings", {}, { staleTime: 60_000, retry: false });
}

/** Active PPh 23 rates for the withholding form. */
export function usePph23Rates() {
  const { taxRates, ...rest } = useTaxRates();
  const rates = useMemo(() => taxRates.filter((rate) => rate.type === "pph_23" && rate.status === "active"), [taxRates]);
  return { ...rest, rates };
}

/**
 * How many tax invoices wait in one status. One page of 100 is enough for a badge:
 * `more` is true when there are further pages.
 */
export function useTaxInvoiceCount(status: TaxInvoiceStatus) {
  const list = useCursorList("/v1/tax/invoices", { limit: 100, filters: { status } });
  return { count: list.rows.length, more: Boolean(list.hasNextPage), isPending: list.isPending };
}
