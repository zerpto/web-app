import { sdk } from "@/lib/api/sdk";
import type {
  AccountInput,
  AccountUpdate,
  ApInvoiceInput,
  ApInvoiceUpdate,
  AllocationsInput,
  ApPaymentInput,
  ApPaymentUpdate,
  ArInvoiceInput,
  ArInvoiceUpdate,
  ArPaymentInput,
  CustomerInput,
  CustomerUpdate,
  ExpenseInput,
  ExpenseUpdate,
  IncomeInput,
  IncomeUpdate,
  ItemInput,
  ItemUpdate,
  JournalEntryInput,
  NotificationSettingsUpdate,
  TaxRateInput,
  TaxRateUpdate,
  VendorInput,
  VendorUpdate,
} from "@zerpto/sdk";
import { callApi } from "./result";

/** A receipt-style attachment's kind: the `receipt` proving the purchase/sale, or the `payment_proof`
 * that money moved. Shared by Expense and Income uploads. */
export type ReceiptAttachmentKind = "receipt" | "payment_proof" | "other";

// ---- Master data ----

/** POST /v1/customers */
export function createCustomer(body: CustomerInput, idempotencyKey: string) {
  return callApi(() =>
    sdk.customers.createCustomer({ idempotencyKey: idempotencyKey, customerInput: body }),
  );
}

/** PATCH /v1/customers/{id}. Only the fields passed are changed. */
export function updateCustomer(id: string, body: CustomerUpdate) {
  return callApi(() => sdk.customers.updateCustomer({ id, customerUpdate: body }));
}

/** DELETE /v1/customers/{id} (archives; the record is kept). */
export function archiveCustomer(id: string) {
  return callApi(() => sdk.customers.archiveCustomer({ id }));
}

/** POST /v1/vendors */
export function createVendor(body: VendorInput, idempotencyKey: string) {
  return callApi(() =>
    sdk.vendors.createVendor({ idempotencyKey: idempotencyKey, vendorInput: body }),
  );
}

/** PATCH /v1/vendors/{id}. Only the fields passed are changed. */
export function updateVendor(id: string, body: VendorUpdate) {
  return callApi(() => sdk.vendors.updateVendor({ id, vendorUpdate: body }));
}

/** DELETE /v1/vendors/{id} (archives; the record is kept). */
export function archiveVendor(id: string) {
  return callApi(() => sdk.vendors.archiveVendor({ id }));
}

/** POST /v1/items */
export function createItem(body: ItemInput, idempotencyKey: string) {
  return callApi(() => sdk.items.createItem({ idempotencyKey: idempotencyKey, itemInput: body }));
}

/** PATCH /v1/items/{id}. Only the fields passed are changed. */
export function updateItem(id: string, body: ItemUpdate) {
  return callApi(() => sdk.items.updateItem({ id, itemUpdate: body }));
}

/** DELETE /v1/items/{id} (archives; the record is kept). */
export function archiveItem(id: string) {
  return callApi(() => sdk.items.archiveItem({ id }));
}

/** POST /v1/tax-rates */
export function createTaxRate(body: TaxRateInput, idempotencyKey: string) {
  return callApi(() =>
    sdk.taxAndCurrencies.createTaxRate({ idempotencyKey: idempotencyKey, taxRateInput: body }),
  );
}

/** PATCH /v1/tax-rates/{id}. Only the fields passed are changed. */
export function updateTaxRate(id: string, body: TaxRateUpdate) {
  return callApi(() => sdk.taxAndCurrencies.updateTaxRate({ id, taxRateUpdate: body }));
}

/** DELETE /v1/tax-rates/{id} (archives; the record is kept). */
export function archiveTaxRate(id: string) {
  return callApi(() => sdk.taxAndCurrencies.archiveTaxRate({ id }));
}

// ---- General ledger ----

/** POST /v1/accounts */
export function createAccount(body: AccountInput, idempotencyKey: string) {
  return callApi(() =>
    sdk.accounts.createAccount({ idempotencyKey: idempotencyKey, accountInput: body }),
  );
}

/** PATCH /v1/accounts/{id}. Only the fields passed are changed. */
export function updateAccount(id: string, body: AccountUpdate) {
  return callApi(() => sdk.accounts.updateAccount({ id, accountUpdate: body }));
}

/** DELETE /v1/accounts/{id} (archives; the record is kept). */
export function archiveAccount(id: string) {
  return callApi(() => sdk.accounts.archiveAccount({ id }));
}

/** POST /v1/gl/journal-entries. Total debits must equal total credits. */
export function createJournalEntry(body: JournalEntryInput, idempotencyKey: string) {
  return callApi(() =>
    sdk.journal.createJournalEntry({ idempotencyKey: idempotencyKey, journalEntryInput: body }),
  );
}

/** POST /v1/gl/journal-entries/{id}/reverse. Entries are never edited: this adds a reversal. */
export function reverseJournalEntry(id: string, idempotencyKey: string) {
  return callApi(() => sdk.journal.reverseJournalEntry({ id, idempotencyKey: idempotencyKey }));
}

/** POST /v1/gl/periods/{id}/close */
export function closePeriod(id: string) {
  return callApi(() => sdk.generalLedger.closePeriod({ id }));
}

// ---- Accounts receivable ----

/** POST /v1/ar/invoices. Creates a draft; nothing hits the ledger until it's posted. */
export function createArInvoice(body: ArInvoiceInput, idempotencyKey: string) {
  return callApi(() =>
    sdk.customerInvoices.createArInvoice({ idempotencyKey: idempotencyKey, arInvoiceInput: body }),
  );
}

/** PATCH /v1/ar/invoices/{id}. Drafts only (posted invoices answer 409). */
export function updateArInvoice(id: string, body: ArInvoiceUpdate) {
  return callApi(() => sdk.customerInvoices.updateArInvoice({ id, arInvoiceUpdate: body }));
}

/** POST /v1/ar/invoices/{id}/confirm. Writes the journal entry and locks the invoice. */
export function postArInvoice(id: string, idempotencyKey: string) {
  return callApi(() => sdk.customerInvoices.postArInvoice({ id, idempotencyKey: idempotencyKey }));
}

/** POST /v1/ar/invoices/{id}/void. Reverses the journal entry; not allowed once paid against. */
export function voidArInvoice(id: string, idempotencyKey: string) {
  return callApi(() => sdk.customerInvoices.voidArInvoice({ id, idempotencyKey: idempotencyKey }));
}

/** POST /v1/ar/payments. Posts to the ledger immediately and reduces `amount_due`. */
export function createArPayment(body: ArPaymentInput, idempotencyKey: string) {
  return callApi(() =>
    sdk.customerPayments.createArPayment({ idempotencyKey: idempotencyKey, arPaymentInput: body }),
  );
}

// ---- Accounts payable ----

/** POST /v1/ap/invoices. Creates a draft; nothing hits the ledger until it's posted. */
export function createApInvoice(body: ApInvoiceInput, idempotencyKey: string) {
  return callApi(() =>
    sdk.apInvoices.createApInvoice({ idempotencyKey: idempotencyKey, apInvoiceInput: body }),
  );
}

/** PATCH /v1/ap/invoices/{id}. Drafts only (posted invoices answer 409). */
export function updateApInvoice(id: string, body: ApInvoiceUpdate) {
  return callApi(() => sdk.apInvoices.updateApInvoice({ id, apInvoiceUpdate: body }));
}

/** POST /v1/ap/invoices/{id}/confirm. Writes the journal entry and locks the invoice. */
export function postApInvoice(id: string, idempotencyKey: string) {
  return callApi(() => sdk.apInvoices.postApInvoice({ id, idempotencyKey: idempotencyKey }));
}

/** POST /v1/ap/invoices/{id}/void. Reverses the journal entry; not allowed once paid against. */
export function voidApInvoice(id: string, idempotencyKey: string) {
  return callApi(() => sdk.apInvoices.voidApInvoice({ id, idempotencyKey: idempotencyKey }));
}

/** POST /v1/ap/payments. Posts to the ledger immediately and reduces `amount_due`. */
export function createApPayment(body: ApPaymentInput, idempotencyKey: string) {
  return callApi(() =>
    sdk.apPayments.createApPayment({ idempotencyKey: idempotencyKey, apPaymentInput: body }),
  );
}

/** POST /v1/ap/payments/{id}/allocations. Applies the unallocated balance to posted bills of the vendor. */
export function allocateApPayment(id: string, body: AllocationsInput, idempotencyKey: string) {
  return callApi(() =>
    sdk.apPayments.allocateApPayment({
      id,
      idempotencyKey: idempotencyKey,
      allocationsInput: body,
    }),
  );
}

/** DELETE /v1/ap/payments/{id}/allocations/{invoice_id}. Takes the amount back to the unallocated balance. */
export function removeApPaymentAllocation(id: string, invoiceId: string) {
  return callApi(() => sdk.apPayments.removeApPaymentAllocation({ id, invoiceId }));
}

// ---- AP payment lifecycle ----

/** PATCH /v1/ap/payments/{id}. Drafts only. */
export function updateApPayment(id: string, body: ApPaymentUpdate) {
  return callApi(() => sdk.apPayments.updateApPayment({ id, apPaymentUpdate: body }));
}

/** POST /v1/ap/payments/{id}/confirm. Posts a draft to the ledger. */
export function postApPayment(id: string, idempotencyKey: string) {
  return callApi(() => sdk.apPayments.postApPayment({ id, idempotencyKey: idempotencyKey }));
}

/** POST /v1/ap/payments/{id}/cancel. Discards a draft. */
export function cancelApPayment(id: string, idempotencyKey: string) {
  return callApi(() => sdk.apPayments.cancelApPayment({ id, idempotencyKey: idempotencyKey }));
}

/** POST /v1/ap/payments/{id}/void. Reverses a posted payment. */
export function voidApPayment(id: string, idempotencyKey: string) {
  return callApi(() => sdk.apPayments.voidApPayment({ id, idempotencyKey: idempotencyKey }));
}

// ---- Expenses ----

/** POST /v1/expenses. Creates a draft; nothing hits the ledger until it's confirmed. */
export function createExpense(body: ExpenseInput, idempotencyKey: string) {
  return callApi(() =>
    sdk.expenses.createExpense({ idempotencyKey: idempotencyKey, expenseInput: body }),
  );
}

/** PATCH /v1/expenses/{id}. Drafts only (posted expenses answer 409). */
export function updateExpense(id: string, body: ExpenseUpdate) {
  return callApi(() => sdk.expenses.updateExpense({ id, expenseUpdate: body }));
}

/** POST /v1/expenses/{id}/confirm. Writes the journal entry and locks the expense. */
export function postExpense(id: string, idempotencyKey: string) {
  return callApi(() => sdk.expenses.postExpense({ id, idempotencyKey: idempotencyKey }));
}

/** POST /v1/expenses/{id}/cancel. Discards a draft that is no longer wanted. */
export function cancelExpense(id: string, idempotencyKey: string) {
  return callApi(() => sdk.expenses.cancelExpense({ id, idempotencyKey: idempotencyKey }));
}

/** POST /v1/expenses/{id}/void. Reverses a posted expense's journal entry. */
export function voidExpense(id: string, idempotencyKey: string) {
  return callApi(() => sdk.expenses.voidExpense({ id, idempotencyKey: idempotencyKey }));
}

/** POST /v1/expenses/{id}/attachments. One `kind` per call; PDF, JPEG or PNG, up to 10 MB. */
export function uploadExpenseAttachment(
  id: string,
  kind: ReceiptAttachmentKind,
  file: File | File[],
  idempotencyKey: string,
) {
  return callApi(() =>
    sdk.expenses.uploadExpenseAttachments({
      id,
      kind: kind as never,
      files: Array.isArray(file) ? file : [file],
      idempotencyKey: idempotencyKey,
    }),
  );
}

/** DELETE /v1/expenses/{id}/attachments/{attachment_id}. Drafts only. */
export function deleteExpenseAttachment(id: string, attachmentId: string) {
  return callApi(() => sdk.expenses.deleteExpenseAttachment({ id, attachmentId }));
}

// ---- Income ----

/** POST /v1/income. Creates a draft; nothing hits the ledger until it's confirmed. */
export function createIncome(body: IncomeInput, idempotencyKey: string) {
  return callApi(() =>
    sdk.income.createIncome({ idempotencyKey: idempotencyKey, incomeInput: body }),
  );
}

/** PATCH /v1/income/{id}. Drafts only (posted income answers 409). */
export function updateIncome(id: string, body: IncomeUpdate) {
  return callApi(() => sdk.income.updateIncome({ id, incomeUpdate: body }));
}

/** POST /v1/income/{id}/confirm. Writes the journal entry and locks the entry. */
export function postIncome(id: string, idempotencyKey: string) {
  return callApi(() => sdk.income.postIncome({ id, idempotencyKey: idempotencyKey }));
}

/** POST /v1/income/{id}/cancel. Discards a draft that is no longer wanted. */
export function cancelIncome(id: string, idempotencyKey: string) {
  return callApi(() => sdk.income.cancelIncome({ id, idempotencyKey: idempotencyKey }));
}

/** POST /v1/income/{id}/void. Reverses a posted income entry's journal entry. */
export function voidIncome(id: string, idempotencyKey: string) {
  return callApi(() => sdk.income.voidIncome({ id, idempotencyKey: idempotencyKey }));
}

/** POST /v1/income/{id}/attachments. One `kind` per call; PDF, JPEG or PNG, up to 10 MB. */
export function uploadIncomeAttachment(
  id: string,
  kind: ReceiptAttachmentKind,
  file: File | File[],
  idempotencyKey: string,
) {
  return callApi(() =>
    sdk.income.uploadIncomeAttachments({
      id,
      kind: kind as never,
      files: Array.isArray(file) ? file : [file],
      idempotencyKey: idempotencyKey,
    }),
  );
}

/** DELETE /v1/income/{id}/attachments/{attachment_id}. Drafts only. */
export function deleteIncomeAttachment(id: string, attachmentId: string) {
  return callApi(() => sdk.income.deleteIncomeAttachment({ id, attachmentId }));
}

// ---- Notifications ----

/** PATCH /v1/notification-settings. Only the fields passed are changed. */
export function updateNotificationSettings(body: NotificationSettingsUpdate) {
  return callApi(() =>
    sdk.notifications.updateNotificationSettings({ notificationSettingsUpdate: body }),
  );
}
