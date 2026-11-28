import type {
  TaxExportInput,
  TaxInvoiceUpdate,
  TaxSettingsUpdate,
  TaxWithholdingInput,
} from "@zerpto/sdk";
import { sdk } from "@/lib/api/sdk";
import { callApi } from "./result";

/** PATCH /v1/tax/settings. Affects tax invoices created afterwards only. */
export function updateTaxSettings(body: TaxSettingsUpdate) {
  return callApi(() => sdk.tax.updateTaxSettings({ taxSettingsUpdate: body }));
}

/** PATCH /v1/tax/invoices/{id}. Records the faktur pajak number and moves the invoice to `issued`. */
export function updateTaxInvoice(id: string, body: TaxInvoiceUpdate) {
  return callApi(() => sdk.tax.updateTaxInvoice({ id, taxInvoiceUpdate: body }));
}

/** POST /v1/tax/exports. Answers 202; poll `GET /v1/tax/exports/{id}` until `ready`. */
export function createTaxExport(body: TaxExportInput, key: string) {
  return callApi(() => sdk.tax.createTaxExport({ idempotencyKey: key, taxExportInput: body }));
}

/** POST /v1/tax/withholdings. Posts the PPh 23 withheld from a vendor bill. */
export function createTaxWithholding(body: TaxWithholdingInput, key: string) {
  return callApi(() =>
    sdk.tax.createTaxWithholding({ idempotencyKey: key, taxWithholdingInput: body }),
  );
}
