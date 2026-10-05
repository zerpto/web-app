import { api } from "./client";
import { callApi } from "./result";
import type { components } from "./schema";

type S = components["schemas"];

// ---- Master data ----

/** POST /v1/customers */
export function createCustomer(body: S["CustomerInput"], idempotencyKey: string) {
  return callApi(() =>
    api.POST("/v1/customers", { params: { header: { "Idempotency-Key": idempotencyKey } }, body }),
  );
}

/** PATCH /v1/customers/{id}. Only the fields passed are changed. */
export function updateCustomer(id: string, body: S["CustomerUpdate"]) {
  return callApi(() => api.PATCH("/v1/customers/{id}", { params: { path: { id } }, body }));
}

/** DELETE /v1/customers/{id} (archives; the record is kept). */
export function archiveCustomer(id: string) {
  return callApi(() => api.DELETE("/v1/customers/{id}", { params: { path: { id } } }));
}

/** POST /v1/vendors */
export function createVendor(body: S["VendorInput"], idempotencyKey: string) {
  return callApi(() =>
    api.POST("/v1/vendors", { params: { header: { "Idempotency-Key": idempotencyKey } }, body }),
  );
}

/** PATCH /v1/vendors/{id}. Only the fields passed are changed. */
export function updateVendor(id: string, body: S["VendorUpdate"]) {
  return callApi(() => api.PATCH("/v1/vendors/{id}", { params: { path: { id } }, body }));
}

/** DELETE /v1/vendors/{id} (archives; the record is kept). */
export function archiveVendor(id: string) {
  return callApi(() => api.DELETE("/v1/vendors/{id}", { params: { path: { id } } }));
}

/** POST /v1/items */
export function createItem(body: S["ItemInput"], idempotencyKey: string) {
  return callApi(() =>
    api.POST("/v1/items", { params: { header: { "Idempotency-Key": idempotencyKey } }, body }),
  );
}

/** PATCH /v1/items/{id}. Only the fields passed are changed. */
export function updateItem(id: string, body: S["ItemUpdate"]) {
  return callApi(() => api.PATCH("/v1/items/{id}", { params: { path: { id } }, body }));
}

/** DELETE /v1/items/{id} (archives; the record is kept). */
export function archiveItem(id: string) {
  return callApi(() => api.DELETE("/v1/items/{id}", { params: { path: { id } } }));
}

/** POST /v1/tax-rates */
export function createTaxRate(body: S["TaxRateInput"], idempotencyKey: string) {
  return callApi(() =>
    api.POST("/v1/tax-rates", { params: { header: { "Idempotency-Key": idempotencyKey } }, body }),
  );
}

/** PATCH /v1/tax-rates/{id}. Only the fields passed are changed. */
export function updateTaxRate(id: string, body: S["TaxRateUpdate"]) {
  return callApi(() => api.PATCH("/v1/tax-rates/{id}", { params: { path: { id } }, body }));
}

/** DELETE /v1/tax-rates/{id} (archives; the record is kept). */
export function archiveTaxRate(id: string) {
  return callApi(() => api.DELETE("/v1/tax-rates/{id}", { params: { path: { id } } }));
}

// ---- General ledger ----

/** POST /v1/accounts */
export function createAccount(body: S["AccountInput"], idempotencyKey: string) {
  return callApi(() =>
    api.POST("/v1/accounts", { params: { header: { "Idempotency-Key": idempotencyKey } }, body }),
  );
}

/** PATCH /v1/accounts/{id}. Only the fields passed are changed. */
export function updateAccount(id: string, body: S["AccountUpdate"]) {
  return callApi(() => api.PATCH("/v1/accounts/{id}", { params: { path: { id } }, body }));
}

/** DELETE /v1/accounts/{id} (archives; the record is kept). */
export function archiveAccount(id: string) {
  return callApi(() => api.DELETE("/v1/accounts/{id}", { params: { path: { id } } }));
}

/** POST /v1/gl/journal-entries. Total debits must equal total credits. */
export function createJournalEntry(body: S["JournalEntryInput"], idempotencyKey: string) {
  return callApi(() =>
    api.POST("/v1/gl/journal-entries", {
      params: { header: { "Idempotency-Key": idempotencyKey } },
      body,
    }),
  );
}

/** POST /v1/gl/journal-entries/{id}/reverse. Entries are never edited: this adds a reversal. */
export function reverseJournalEntry(id: string, idempotencyKey: string) {
  return callApi(() =>
    api.POST("/v1/gl/journal-entries/{id}/reverse", {
      params: { path: { id }, header: { "Idempotency-Key": idempotencyKey } },
    }),
  );
}

/** POST /v1/gl/periods/{id}/close */
export function closePeriod(id: string) {
  return callApi(() => api.POST("/v1/gl/periods/{id}/close", { params: { path: { id } } }));
}

// ---- Accounts receivable ----

/** POST /v1/ar/invoices. Creates a draft; nothing hits the ledger until it's posted. */
export function createArInvoice(body: S["ArInvoiceInput"], idempotencyKey: string) {
  return callApi(() =>
    api.POST("/v1/ar/invoices", { params: { header: { "Idempotency-Key": idempotencyKey } }, body }),
  );
}

/** PATCH /v1/ar/invoices/{id}. Drafts only (posted invoices answer 409). */
export function updateArInvoice(id: string, body: S["ArInvoiceUpdate"]) {
  return callApi(() =>
    api.PATCH("/v1/ar/invoices/{id}", { params: { path: { id } }, body }),
  );
}

/** POST /v1/ar/invoices/{id}/post. Writes the journal entry and locks the invoice. */
export function postArInvoice(id: string, idempotencyKey: string) {
  return callApi(() =>
    api.POST("/v1/ar/invoices/{id}/post", {
      params: { path: { id }, header: { "Idempotency-Key": idempotencyKey } },
    }),
  );
}

/** POST /v1/ar/invoices/{id}/void. Reverses the journal entry; not allowed once paid against. */
export function voidArInvoice(id: string, idempotencyKey: string) {
  return callApi(() =>
    api.POST("/v1/ar/invoices/{id}/void", {
      params: { path: { id }, header: { "Idempotency-Key": idempotencyKey } },
    }),
  );
}

/** POST /v1/ar/payments. Posts to the ledger immediately and reduces `amount_due`. */
export function createArPayment(body: S["ArPaymentInput"], idempotencyKey: string) {
  return callApi(() =>
    api.POST("/v1/ar/payments", { params: { header: { "Idempotency-Key": idempotencyKey } }, body }),
  );
}

// ---- Accounts payable ----

/** POST /v1/ap/invoices. Creates a draft; nothing hits the ledger until it's posted. */
export function createApInvoice(body: S["ApInvoiceInput"], idempotencyKey: string) {
  return callApi(() =>
    api.POST("/v1/ap/invoices", { params: { header: { "Idempotency-Key": idempotencyKey } }, body }),
  );
}

/** PATCH /v1/ap/invoices/{id}. Drafts only (posted invoices answer 409). */
export function updateApInvoice(id: string, body: S["ApInvoiceUpdate"]) {
  return callApi(() =>
    api.PATCH("/v1/ap/invoices/{id}", { params: { path: { id } }, body }),
  );
}

/** POST /v1/ap/invoices/{id}/post. Writes the journal entry and locks the invoice. */
export function postApInvoice(id: string, idempotencyKey: string) {
  return callApi(() =>
    api.POST("/v1/ap/invoices/{id}/post", {
      params: { path: { id }, header: { "Idempotency-Key": idempotencyKey } },
    }),
  );
}

/** POST /v1/ap/invoices/{id}/void. Reverses the journal entry; not allowed once paid against. */
export function voidApInvoice(id: string, idempotencyKey: string) {
  return callApi(() =>
    api.POST("/v1/ap/invoices/{id}/void", {
      params: { path: { id }, header: { "Idempotency-Key": idempotencyKey } },
    }),
  );
}

/** POST /v1/ap/payments. Posts to the ledger immediately and reduces `amount_due`. */
export function createApPayment(body: S["ApPaymentInput"], idempotencyKey: string) {
  return callApi(() =>
    api.POST("/v1/ap/payments", { params: { header: { "Idempotency-Key": idempotencyKey } }, body }),
  );
}

// ---- Notifications ----

/** PATCH /v1/notification-settings. Only the fields passed are changed. */
export function updateNotificationSettings(body: S["NotificationSettingsUpdate"]) {
  return callApi(() => api.PATCH("/v1/notification-settings", { body }));
}
