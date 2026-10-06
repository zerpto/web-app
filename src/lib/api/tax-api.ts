import { api } from "./client";
import { callApi } from "./result";
import type { components } from "./schema";

type S = components["schemas"];

const idem = (key: string) => ({ "Idempotency-Key": key });

/** PATCH /v1/tax/settings. Affects tax invoices created afterwards only. */
export function updateTaxSettings(body: S["TaxSettingsUpdate"]) {
  return callApi(() => api.PATCH("/v1/tax/settings", { body }));
}

/** PATCH /v1/tax/invoices/{id}. Records the faktur pajak number and moves the invoice to `issued`. */
export function updateTaxInvoice(id: string, body: S["TaxInvoiceUpdate"]) {
  return callApi(() => api.PATCH("/v1/tax/invoices/{id}", { params: { path: { id } }, body }));
}

/** POST /v1/tax/exports. Answers 202; poll `GET /v1/tax/exports/{id}` until `ready`. */
export function createTaxExport(body: S["TaxExportInput"], key: string) {
  return callApi(() => api.POST("/v1/tax/exports", { params: { header: idem(key) }, body }));
}

/** POST /v1/tax/withholdings. Posts the PPh 23 withheld from a vendor bill. */
export function createTaxWithholding(body: S["TaxWithholdingInput"], key: string) {
  return callApi(() => api.POST("/v1/tax/withholdings", { params: { header: idem(key) }, body }));
}
