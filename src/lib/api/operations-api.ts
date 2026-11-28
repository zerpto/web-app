import { sdk } from "@/lib/api/sdk";
import type {
  ApprovalRuleInput,
  ApprovalRuleUpdate,
  BankMatchInput,
  BankReconciliationInput,
  BillFromPurchaseOrderInput,
  BillFromReceiptsInput,
  CashAccountInput,
  CreditCardInput,
  CreditCardPaymentInput,
  CreditCardPaymentUpdate,
  CreditCardUpdate,
  CashAccountUpdate,
  CashTransferInput,
  CashTransferUpdate,
  DeliveryInput,
  GoodsReceiptInput,
  GoodsReceiptUpdate,
  InvoiceFromSalesOrderInput,
  PurchaseOrderInput,
  PurchaseOrderUpdate,
  QuotationInput,
  QuotationUpdate,
  RfqInput,
  RfqQuoteInput,
  RfqQuoteUpdate,
  RfqUpdate,
  SalesOrderInput,
  SalesOrderUpdate,
  StockAdjustmentInput,
  StockTransferInput,
  WarehouseInput,
  WarehouseUpdate,
  WebhookInput,
  WebhookUpdate,
} from "@zerpto/sdk";
import { callApi } from "./result";

// ---- Sales: quotations, orders, deliveries ----

/** POST /v1/sales/quotations */
export function createQuotation(body: QuotationInput, key: string) {
  return callApi(() =>
    sdk.quotations.createQuotation({ idempotencyKey: key, quotationInput: body }),
  );
}

/** PATCH /v1/sales/quotations/{id}. `status` moves draft → sent → accepted. */
export function updateQuotation(id: string, body: QuotationUpdate) {
  return callApi(() => sdk.quotations.updateQuotation({ id, quotationUpdate: body }));
}

/** POST /v1/sales/quotations/{id}/convert */
export function convertQuotation(id: string, key: string) {
  return callApi(() => sdk.salesOrders.convertQuotation({ id, idempotencyKey: key }));
}

/** POST /v1/sales/orders */
export function createSalesOrder(body: SalesOrderInput, key: string) {
  return callApi(() =>
    sdk.salesOrders.createSalesOrder({ idempotencyKey: key, salesOrderInput: body }),
  );
}

/** PATCH /v1/sales/orders/{id}. Drafts only. */
export function updateSalesOrder(id: string, body: SalesOrderUpdate) {
  return callApi(() => sdk.salesOrders.updateSalesOrder({ id, salesOrderUpdate: body }));
}

/** POST /v1/sales/orders/{id}/confirm */
export function confirmSalesOrder(id: string, key: string) {
  return callApi(() => sdk.salesOrders.confirmSalesOrder({ id, idempotencyKey: key }));
}

/** POST /v1/sales/orders/{id}/cancel */
export function cancelSalesOrder(id: string, key: string) {
  return callApi(() => sdk.salesOrders.cancelSalesOrder({ id, idempotencyKey: key }));
}

/** POST /v1/sales/orders/{id}/invoice. Creates a draft AR invoice from delivered quantities. */
export function createInvoiceFromSalesOrder(
  id: string,
  body: InvoiceFromSalesOrderInput,
  key: string,
) {
  return callApi(() =>
    sdk.sales.createInvoiceFromSalesOrder({
      id,
      idempotencyKey: key,
      invoiceFromSalesOrderInput: body,
    }),
  );
}

/** POST /v1/sales/deliveries */
export function createDelivery(body: DeliveryInput, key: string) {
  return callApi(() => sdk.deliveries.createDelivery({ idempotencyKey: key, deliveryInput: body }));
}

/** POST /v1/sales/deliveries/{id}/confirm. Moves stock out and posts COGS. */
export function postDelivery(id: string, key: string) {
  return callApi(() => sdk.deliveries.postDelivery({ id, idempotencyKey: key }));
}

// ---- Purchasing: requests for quotation ----

/** POST /v1/purchasing/rfqs */
export function createRfq(body: RfqInput, key: string) {
  return callApi(() => sdk.rfq.createRfq({ idempotencyKey: key, rfqInput: body }));
}

/** PATCH /v1/purchasing/rfqs/{id}. Drafts only; `lines` and `vendorIds` replace the old lists. */
export function updateRfq(id: string, body: RfqUpdate) {
  return callApi(() => sdk.rfq.updateRfq({ id, rfqUpdate: body }));
}

/** POST /v1/purchasing/rfqs/{id}/send. Emails every invited vendor. */
export function sendRfq(id: string, key: string) {
  return callApi(() => sdk.rfq.sendRfq({ id, idempotencyKey: key }));
}

/** GET /v1/purchasing/rfqs/{id}/vendors/{vendor_id}/document. A short-lived link to the PDF for one vendor. */
export function getRfqVendorDocument(id: string, vendorId: string) {
  return callApi(() => sdk.rfq.getRfqVendorDocument({ id, vendorId }));
}

/** POST /v1/purchasing/rfqs/{id}/cancel */
export function cancelRfq(id: string, key: string) {
  return callApi(() => sdk.rfq.cancelRfq({ id, idempotencyKey: key }));
}

/** POST /v1/purchasing/rfqs/{id}/award. Awarding again swaps the winner until it is converted. */
export function awardRfq(id: string, quoteId: string, key: string) {
  return callApi(() => sdk.rfq.awardRfq({ id, idempotencyKey: key, rfqAwardInput: { quoteId } }));
}

/** POST /v1/purchasing/rfqs/{id}/convert. Returns the new draft purchase order. */
export function convertRfq(id: string, key: string) {
  return callApi(() => sdk.rfq.convertRfq({ id, idempotencyKey: key }));
}

/** POST /v1/purchasing/rfqs/{id}/quotes. One quote per invited vendor. */
export function createRfqQuote(id: string, body: RfqQuoteInput, key: string) {
  return callApi(() => sdk.rfq.createRfqQuote({ id, idempotencyKey: key, rfqQuoteInput: body }));
}

/** PATCH /v1/purchasing/rfqs/{id}/quotes/{quote_id}. `lines` replaces the old list. */
export function updateRfqQuote(id: string, quoteId: string, body: RfqQuoteUpdate) {
  return callApi(() => sdk.rfq.updateRfqQuote({ id, quoteId, rfqQuoteUpdate: body }));
}

// ---- Purchasing ----

/** POST /v1/purchasing/orders */
export function createPurchaseOrder(body: PurchaseOrderInput, key: string) {
  return callApi(() =>
    sdk.orders.createPurchaseOrder({ idempotencyKey: key, purchaseOrderInput: body }),
  );
}

/** PATCH /v1/purchasing/orders/{id}. Drafts only. */
export function updatePurchaseOrder(id: string, body: PurchaseOrderUpdate) {
  return callApi(() => sdk.orders.updatePurchaseOrder({ id, purchaseOrderUpdate: body }));
}

/** POST /v1/purchasing/orders/{id}/submit. Goes to approval when a rule covers the total. */
export function submitPurchaseOrder(id: string, key: string) {
  return callApi(() => sdk.orders.submitPurchaseOrder({ id, idempotencyKey: key }));
}

/** POST /v1/purchasing/orders/{id}/cancel */
export function cancelPurchaseOrder(id: string, key: string) {
  return callApi(() => sdk.orders.cancelPurchaseOrder({ id, idempotencyKey: key }));
}

/** POST /v1/purchasing/orders/{id}/close. Releases the quantity not yet received. */
export function closePurchaseOrder(id: string, key: string) {
  return callApi(() => sdk.orders.closePurchaseOrder({ id, idempotencyKey: key }));
}

/** POST /v1/purchasing/orders/{id}/bill. Creates a draft AP bill (three-way match). */
export function createBillFromPurchaseOrder(
  id: string,
  body: BillFromPurchaseOrderInput,
  key: string,
) {
  return callApi(() =>
    sdk.purchaseBills.createBillFromPurchaseOrder({
      id,
      idempotencyKey: key,
      billFromPurchaseOrderInput: body,
    }),
  );
}

/** POST /v1/purchasing/receipts */
export function createGoodsReceipt(body: GoodsReceiptInput, key: string) {
  return callApi(() =>
    sdk.goodsReceipts.createGoodsReceipt({ idempotencyKey: key, goodsReceiptInput: body }),
  );
}

/** PATCH /v1/purchasing/receipts/{id}. Draft only; `lines`, when sent, replace the whole list. */
export function updateGoodsReceipt(id: string, body: GoodsReceiptUpdate) {
  return callApi(() => sdk.goodsReceipts.updateGoodsReceipt({ id, goodsReceiptUpdate: body }));
}

/** POST /v1/purchasing/receipts/{id}/cancel. Draft only: nothing moved, nothing booked. */
export function cancelGoodsReceipt(id: string, key: string) {
  return callApi(() => sdk.goodsReceipts.cancelGoodsReceipt({ id, idempotencyKey: key }));
}

/** POST /v1/purchasing/receipts/{id}/confirm. Moves stock in and posts the GRNI accrual. */
export function postGoodsReceipt(id: string, key: string) {
  return callApi(() => sdk.goodsReceipts.postGoodsReceipt({ id, idempotencyKey: key }));
}

/** POST /v1/purchasing/receipts/{id}/delivery-note. Replaces the receipt's delivery note. */
export function uploadReceiptDeliveryNote(id: string, file: File, key: string) {
  return callApi(() =>
    sdk.goodsReceipts.uploadGoodsReceiptDeliveryNote({ id, file, idempotencyKey: key }),
  );
}

/** POST /v1/purchasing/receipts/{id}/evidences. Appends supporting files to the receipt. */
export function uploadReceiptEvidences(id: string, files: File[], key: string) {
  return callApi(() =>
    sdk.goodsReceipts.uploadGoodsReceiptEvidences({ id, files, idempotencyKey: key }),
  );
}

/** POST /v1/purchasing/bills. One draft bill from posted receipts of one vendor, across purchase orders. */
export function createBillFromReceipts(body: BillFromReceiptsInput, key: string) {
  return callApi(() =>
    sdk.purchaseBills.createBillFromReceipts({ idempotencyKey: key, billFromReceiptsInput: body }),
  );
}

/** POST /v1/purchasing/invoice-documents. Uploads the vendor's invoice (PDF, JPEG or PNG, up to 10 MB). */
export function uploadInvoiceDocument(file: File, key: string) {
  return callApi(() => sdk.purchaseBills.uploadInvoiceDocument({ idempotencyKey: key, file }));
}

// ---- Inventory ----

/** POST /v1/inventory/warehouses */
export function createWarehouse(body: WarehouseInput, key: string) {
  return callApi(() =>
    sdk.warehouses.createWarehouse({ idempotencyKey: key, warehouseInput: body }),
  );
}

/** PATCH /v1/inventory/warehouses/{id} */
export function updateWarehouse(id: string, body: WarehouseUpdate) {
  return callApi(() => sdk.warehouses.updateWarehouse({ id, warehouseUpdate: body }));
}

/** DELETE /v1/inventory/warehouses/{id} (archives; refused while stock remains). */
export function archiveWarehouse(id: string) {
  return callApi(() => sdk.warehouses.archiveWarehouse({ id }));
}

/** POST /v1/inventory/adjustments */
export function createStockAdjustment(body: StockAdjustmentInput, key: string) {
  return callApi(() =>
    sdk.adjustments.createStockAdjustment({ idempotencyKey: key, stockAdjustmentInput: body }),
  );
}

/** POST /v1/inventory/adjustments/{id}/confirm */
export function postStockAdjustment(id: string, key: string) {
  return callApi(() => sdk.adjustments.postStockAdjustment({ id, idempotencyKey: key }));
}

/** POST /v1/inventory/transfers */
export function createStockTransfer(body: StockTransferInput, key: string) {
  return callApi(() =>
    sdk.transfers.createStockTransfer({ idempotencyKey: key, stockTransferInput: body }),
  );
}

/** POST /v1/inventory/transfers/{id}/confirm */
export function postStockTransfer(id: string, key: string) {
  return callApi(() => sdk.transfers.postStockTransfer({ id, idempotencyKey: key }));
}

// ---- Cash accounts & transfers ----

/** POST /v1/cash/accounts */
export function createCashAccount(body: CashAccountInput, key: string) {
  return callApi(() =>
    sdk.cashAccounts.createCashAccount({ idempotencyKey: key, cashAccountInput: body }),
  );
}

/** PATCH /v1/cash/accounts/{id} */
export function updateCashAccount(id: string, body: CashAccountUpdate) {
  return callApi(() => sdk.cashAccounts.updateCashAccount({ id, cashAccountUpdate: body }));
}

/** POST /v1/credit-cards */
export function createCreditCard(body: CreditCardInput, key: string) {
  return callApi(() =>
    sdk.creditCards.createCreditCard({ idempotencyKey: key, creditCardInput: body }),
  );
}

/** PATCH /v1/credit-cards/{id} */
export function updateCreditCard(id: string, body: CreditCardUpdate) {
  return callApi(() => sdk.creditCards.updateCreditCard({ id, creditCardUpdate: body }));
}

// ---- Credit card payments ----

/** POST /v1/credit-cards/payments. Records a draft; nothing posts to the GL until it is confirmed. */
export function createCreditCardPayment(body: CreditCardPaymentInput, key: string) {
  return callApi(() =>
    sdk.creditCardPayments.createCreditCardPayment({
      idempotencyKey: key,
      creditCardPaymentInput: body,
    }),
  );
}

/** PATCH /v1/credit-cards/payments/{id}. Drafts only. */
export function updateCreditCardPayment(id: string, body: CreditCardPaymentUpdate) {
  return callApi(() =>
    sdk.creditCardPayments.updateCreditCardPayment({ id, creditCardPaymentUpdate: body }),
  );
}

/** POST /v1/credit-cards/payments/{id}/confirm. Posts the journal entry and locks the payment. */
export function postCreditCardPayment(id: string, key: string) {
  return callApi(() => sdk.creditCardPayments.postCreditCardPayment({ id, idempotencyKey: key }));
}

/** POST /v1/credit-cards/payments/{id}/cancel. Drops a draft; nothing was posted. */
export function cancelCreditCardPayment(id: string, key: string) {
  return callApi(() => sdk.creditCardPayments.cancelCreditCardPayment({ id, idempotencyKey: key }));
}

/** POST /v1/credit-cards/payments/{id}/void. Reverses a posted payment. */
export function voidCreditCardPayment(id: string, key: string) {
  return callApi(() => sdk.creditCardPayments.voidCreditCardPayment({ id, idempotencyKey: key }));
}

/** POST /v1/cash/transfers. Records a draft; nothing posts to the GL until it is confirmed. */
export function createCashTransfer(body: CashTransferInput, key: string) {
  return callApi(() =>
    sdk.cashTransfers.createCashTransfer({ idempotencyKey: key, cashTransferInput: body }),
  );
}

/** PATCH /v1/cash/transfers/{id}. Drafts only (anything else answers 409). */
export function updateCashTransfer(id: string, body: CashTransferUpdate) {
  return callApi(() => sdk.cashTransfers.updateCashTransfer({ id, cashTransferUpdate: body }));
}

/** POST /v1/cash/transfers/{id}/confirm. Posts the draft: debits the destination, credits the source. */
export function postCashTransfer(id: string, key: string) {
  return callApi(() => sdk.cashTransfers.postCashTransfer({ id, idempotencyKey: key }));
}

/** POST /v1/cash/transfers/{id}/cancel. Drops a draft; nothing was posted. */
export function cancelCashTransfer(id: string, key: string) {
  return callApi(() => sdk.cashTransfers.cancelCashTransfer({ id, idempotencyKey: key }));
}

/**
 * POST /v1/cash/transfers/{id}/attachment (multipart). The transfer proof: one file, PDF, JPEG or
 * PNG up to 10 MB; uploading again replaces it. Allowed on posted and void transfers.
 */
export function uploadCashTransferAttachment(id: string, file: File, key: string) {
  return callApi(() =>
    sdk.cashTransfers.uploadCashTransferAttachment({ id, file, idempotencyKey: key }),
  );
}

/** POST /v1/cash/transfers/{id}/void. Reverses a transfer posted by mistake. */
export function voidCashTransfer(id: string, key: string) {
  return callApi(() => sdk.cashTransfers.voidCashTransfer({ id, idempotencyKey: key }));
}

// ---- Bank reconciliation ----

/** POST /v1/cash/accounts/{id}/statements (multipart). */
export function uploadBankStatement(id: string, file: File, format: "csv" | "mt940", key: string) {
  return callApi(() =>
    sdk.statements.uploadBankStatement({ id, idempotencyKey: key, file, format }),
  );
}

/** POST /v1/bank/statement-lines/{id}/match */
export function matchStatementLine(id: string, body: BankMatchInput, key: string) {
  return callApi(() =>
    sdk.statements.matchBankStatementLine({ id, idempotencyKey: key, bankMatchInput: body }),
  );
}

/** POST /v1/bank/statement-lines/{id}/unmatch */
export function unmatchStatementLine(id: string, key: string) {
  return callApi(() => sdk.statements.unmatchBankStatementLine({ id, idempotencyKey: key }));
}

/** POST /v1/bank/reconciliations */
export function createReconciliation(body: BankReconciliationInput, key: string) {
  return callApi(() =>
    sdk.bank.createBankReconciliation({ idempotencyKey: key, bankReconciliationInput: body }),
  );
}

/** POST /v1/bank/reconciliations/{id}/complete */
export function completeReconciliation(id: string, key: string) {
  return callApi(() => sdk.bank.completeBankReconciliation({ id, idempotencyKey: key }));
}

// ---- Approvals ----

/** POST /v1/iam/approval-rules */
export function createApprovalRule(body: ApprovalRuleInput, key: string) {
  return callApi(() =>
    sdk.approvals.createApprovalRule({ idempotencyKey: key, approvalRuleInput: body }),
  );
}

/** PATCH /v1/iam/approval-rules/{id} */
export function updateApprovalRule(id: string, body: ApprovalRuleUpdate) {
  return callApi(() => sdk.approvals.updateApprovalRule({ id, approvalRuleUpdate: body }));
}

/** DELETE /v1/iam/approval-rules/{id} */
export function deleteApprovalRule(id: string) {
  return callApi(() => sdk.approvals.deleteApprovalRule({ id }));
}

/** POST /v1/iam/approvals/{id}/approve */
export function approveApproval(id: string, comment: string, key: string) {
  return callApi(() =>
    sdk.approvals.approveApproval({
      id,
      idempotencyKey: key,
      approvalDecisionInput: { comment: comment || null },
    }),
  );
}

/** POST /v1/iam/approvals/{id}/reject. The document goes back to draft. */
export function rejectApproval(id: string, reason: string, key: string) {
  return callApi(() =>
    sdk.approvals.rejectApproval({ id, idempotencyKey: key, approvalRejectInput: { reason } }),
  );
}

// ---- Webhooks ----

/** POST /v1/webhooks. The response carries the signing secret, shown once. */
export function createWebhook(body: WebhookInput, key: string) {
  return callApi(() => sdk.webhooks.createWebhook({ idempotencyKey: key, webhookInput: body }));
}

/** PATCH /v1/webhooks/{id} */
export function updateWebhook(id: string, body: WebhookUpdate) {
  return callApi(() => sdk.webhooks.updateWebhook({ id, webhookUpdate: body }));
}

/** DELETE /v1/webhooks/{id} */
export function deleteWebhook(id: string) {
  return callApi(() => sdk.webhooks.deleteWebhook({ id }));
}

/** POST /v1/webhooks/{id}/rotate-secret. The old secret stops working at once. */
export function rotateWebhookSecret(id: string, key: string) {
  return callApi(() => sdk.webhooks.rotateWebhookSecret({ id, idempotencyKey: key }));
}

/** POST /v1/webhooks/{id}/test. Sends one synthetic event and returns the delivery result. */
export function testWebhook(id: string, eventType: string | undefined) {
  return callApi(() =>
    sdk.webhooks.testWebhook({ id, webhookTestInput: { eventType: eventType } }),
  );
}
