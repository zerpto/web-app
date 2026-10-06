import { api } from "./client";
import { callApi } from "./result";
import type { components } from "./schema";

type S = components["schemas"];

const idem = (key: string) => ({ "Idempotency-Key": key });

// ---- Sales: quotations, orders, deliveries ----

/** POST /v1/sales/quotations */
export function createQuotation(body: S["QuotationInput"], key: string) {
  return callApi(() => api.POST("/v1/sales/quotations", { params: { header: idem(key) }, body }));
}

/** PATCH /v1/sales/quotations/{id}. `status` moves draft → sent → accepted. */
export function updateQuotation(id: string, body: S["QuotationUpdate"]) {
  return callApi(() => api.PATCH("/v1/sales/quotations/{id}", { params: { path: { id } }, body }));
}

/** POST /v1/sales/quotations/{id}/convert */
export function convertQuotation(id: string, key: string) {
  return callApi(() =>
    api.POST("/v1/sales/quotations/{id}/convert", { params: { path: { id }, header: idem(key) } }),
  );
}

/** POST /v1/sales/orders */
export function createSalesOrder(body: S["SalesOrderInput"], key: string) {
  return callApi(() => api.POST("/v1/sales/orders", { params: { header: idem(key) }, body }));
}

/** PATCH /v1/sales/orders/{id}. Drafts only. */
export function updateSalesOrder(id: string, body: S["SalesOrderUpdate"]) {
  return callApi(() => api.PATCH("/v1/sales/orders/{id}", { params: { path: { id } }, body }));
}

/** POST /v1/sales/orders/{id}/confirm */
export function confirmSalesOrder(id: string, key: string) {
  return callApi(() =>
    api.POST("/v1/sales/orders/{id}/confirm", { params: { path: { id }, header: idem(key) } }),
  );
}

/** POST /v1/sales/orders/{id}/cancel */
export function cancelSalesOrder(id: string, key: string) {
  return callApi(() =>
    api.POST("/v1/sales/orders/{id}/cancel", { params: { path: { id }, header: idem(key) } }),
  );
}

/** POST /v1/sales/orders/{id}/invoice. Creates a draft AR invoice from delivered quantities. */
export function createInvoiceFromSalesOrder(id: string, body: S["InvoiceFromSalesOrderInput"], key: string) {
  return callApi(() =>
    api.POST("/v1/sales/orders/{id}/invoice", { params: { path: { id }, header: idem(key) }, body }),
  );
}

/** POST /v1/sales/deliveries */
export function createDelivery(body: S["DeliveryInput"], key: string) {
  return callApi(() => api.POST("/v1/sales/deliveries", { params: { header: idem(key) }, body }));
}

/** POST /v1/sales/deliveries/{id}/post. Moves stock out and posts COGS. */
export function postDelivery(id: string, key: string) {
  return callApi(() =>
    api.POST("/v1/sales/deliveries/{id}/post", { params: { path: { id }, header: idem(key) } }),
  );
}

// ---- Purchasing ----

/** POST /v1/purchasing/orders */
export function createPurchaseOrder(body: S["PurchaseOrderInput"], key: string) {
  return callApi(() => api.POST("/v1/purchasing/orders", { params: { header: idem(key) }, body }));
}

/** PATCH /v1/purchasing/orders/{id}. Drafts only. */
export function updatePurchaseOrder(id: string, body: S["PurchaseOrderUpdate"]) {
  return callApi(() => api.PATCH("/v1/purchasing/orders/{id}", { params: { path: { id } }, body }));
}

/** POST /v1/purchasing/orders/{id}/submit. Goes to approval when a rule covers the total. */
export function submitPurchaseOrder(id: string, key: string) {
  return callApi(() =>
    api.POST("/v1/purchasing/orders/{id}/submit", { params: { path: { id }, header: idem(key) } }),
  );
}

/** POST /v1/purchasing/orders/{id}/cancel */
export function cancelPurchaseOrder(id: string, key: string) {
  return callApi(() =>
    api.POST("/v1/purchasing/orders/{id}/cancel", { params: { path: { id }, header: idem(key) } }),
  );
}

/** POST /v1/purchasing/orders/{id}/close. Releases the quantity not yet received. */
export function closePurchaseOrder(id: string, key: string) {
  return callApi(() =>
    api.POST("/v1/purchasing/orders/{id}/close", { params: { path: { id }, header: idem(key) } }),
  );
}

/** POST /v1/purchasing/orders/{id}/bill. Creates a draft AP bill (three-way match). */
export function createBillFromPurchaseOrder(id: string, body: S["BillFromPurchaseOrderInput"], key: string) {
  return callApi(() =>
    api.POST("/v1/purchasing/orders/{id}/bill", { params: { path: { id }, header: idem(key) }, body }),
  );
}

/** POST /v1/purchasing/receipts */
export function createGoodsReceipt(body: S["GoodsReceiptInput"], key: string) {
  return callApi(() => api.POST("/v1/purchasing/receipts", { params: { header: idem(key) }, body }));
}

/** POST /v1/purchasing/receipts/{id}/post. Moves stock in and posts the GRNI accrual. */
export function postGoodsReceipt(id: string, key: string) {
  return callApi(() =>
    api.POST("/v1/purchasing/receipts/{id}/post", { params: { path: { id }, header: idem(key) } }),
  );
}

// ---- Inventory ----

/** POST /v1/inventory/warehouses */
export function createWarehouse(body: S["WarehouseInput"], key: string) {
  return callApi(() => api.POST("/v1/inventory/warehouses", { params: { header: idem(key) }, body }));
}

/** PATCH /v1/inventory/warehouses/{id} */
export function updateWarehouse(id: string, body: S["WarehouseUpdate"]) {
  return callApi(() => api.PATCH("/v1/inventory/warehouses/{id}", { params: { path: { id } }, body }));
}

/** DELETE /v1/inventory/warehouses/{id} (archives; refused while stock remains). */
export function archiveWarehouse(id: string) {
  return callApi(() => api.DELETE("/v1/inventory/warehouses/{id}", { params: { path: { id } } }));
}

/** POST /v1/inventory/adjustments */
export function createStockAdjustment(body: S["StockAdjustmentInput"], key: string) {
  return callApi(() => api.POST("/v1/inventory/adjustments", { params: { header: idem(key) }, body }));
}

/** POST /v1/inventory/adjustments/{id}/post */
export function postStockAdjustment(id: string, key: string) {
  return callApi(() =>
    api.POST("/v1/inventory/adjustments/{id}/post", { params: { path: { id }, header: idem(key) } }),
  );
}

/** POST /v1/inventory/transfers */
export function createStockTransfer(body: S["StockTransferInput"], key: string) {
  return callApi(() => api.POST("/v1/inventory/transfers", { params: { header: idem(key) }, body }));
}

/** POST /v1/inventory/transfers/{id}/post */
export function postStockTransfer(id: string, key: string) {
  return callApi(() =>
    api.POST("/v1/inventory/transfers/{id}/post", { params: { path: { id }, header: idem(key) } }),
  );
}

// ---- Bank reconciliation ----

/** POST /v1/bank/accounts */
export function createBankAccount(body: S["BankAccountInput"], key: string) {
  return callApi(() => api.POST("/v1/bank/accounts", { params: { header: idem(key) }, body }));
}

/** PATCH /v1/bank/accounts/{id} */
export function updateBankAccount(id: string, body: S["BankAccountUpdate"]) {
  return callApi(() => api.PATCH("/v1/bank/accounts/{id}", { params: { path: { id } }, body }));
}

/** POST /v1/bank/accounts/{id}/statements (multipart). */
export function uploadBankStatement(id: string, file: File, format: "csv" | "mt940", key: string) {
  return callApi(() =>
    api.POST("/v1/bank/accounts/{id}/statements", {
      params: { path: { id }, header: idem(key) },
      // The generated type says `string` for the binary field; the serializer sends real form data.
      body: { file: file as unknown as string, format },
      bodySerializer: () => {
        const form = new FormData();
        form.append("file", file);
        form.append("format", format);
        return form;
      },
    }),
  );
}

/** POST /v1/bank/statement-lines/{id}/match */
export function matchStatementLine(id: string, body: S["BankMatchInput"], key: string) {
  return callApi(() =>
    api.POST("/v1/bank/statement-lines/{id}/match", { params: { path: { id }, header: idem(key) }, body }),
  );
}

/** POST /v1/bank/statement-lines/{id}/unmatch */
export function unmatchStatementLine(id: string, key: string) {
  return callApi(() =>
    api.POST("/v1/bank/statement-lines/{id}/unmatch", { params: { path: { id }, header: idem(key) } }),
  );
}

/** POST /v1/bank/reconciliations */
export function createReconciliation(body: S["BankReconciliationInput"], key: string) {
  return callApi(() => api.POST("/v1/bank/reconciliations", { params: { header: idem(key) }, body }));
}

/** POST /v1/bank/reconciliations/{id}/complete */
export function completeReconciliation(id: string, key: string) {
  return callApi(() =>
    api.POST("/v1/bank/reconciliations/{id}/complete", { params: { path: { id }, header: idem(key) } }),
  );
}

// ---- Approvals ----

/** POST /v1/approval-rules */
export function createApprovalRule(body: S["ApprovalRuleInput"], key: string) {
  return callApi(() => api.POST("/v1/approval-rules", { params: { header: idem(key) }, body }));
}

/** PATCH /v1/approval-rules/{id} */
export function updateApprovalRule(id: string, body: S["ApprovalRuleUpdate"]) {
  return callApi(() => api.PATCH("/v1/approval-rules/{id}", { params: { path: { id } }, body }));
}

/** DELETE /v1/approval-rules/{id} */
export function deleteApprovalRule(id: string) {
  return callApi(() => api.DELETE("/v1/approval-rules/{id}", { params: { path: { id } } }));
}

/** POST /v1/approvals/{id}/approve */
export function approveApproval(id: string, comment: string, key: string) {
  return callApi(() =>
    api.POST("/v1/approvals/{id}/approve", {
      params: { path: { id }, header: idem(key) },
      body: { comment: comment || null },
    }),
  );
}

/** POST /v1/approvals/{id}/reject. The document goes back to draft. */
export function rejectApproval(id: string, reason: string, key: string) {
  return callApi(() =>
    api.POST("/v1/approvals/{id}/reject", {
      params: { path: { id }, header: idem(key) },
      body: { reason },
    }),
  );
}

// ---- Webhooks ----

/** POST /v1/webhooks. The response carries the signing secret, shown once. */
export function createWebhook(body: S["WebhookInput"], key: string) {
  return callApi(() => api.POST("/v1/webhooks", { params: { header: idem(key) }, body }));
}

/** PATCH /v1/webhooks/{id} */
export function updateWebhook(id: string, body: S["WebhookUpdate"]) {
  return callApi(() => api.PATCH("/v1/webhooks/{id}", { params: { path: { id } }, body }));
}

/** DELETE /v1/webhooks/{id} */
export function deleteWebhook(id: string) {
  return callApi(() => api.DELETE("/v1/webhooks/{id}", { params: { path: { id } } }));
}

/** POST /v1/webhooks/{id}/rotate-secret. The old secret stops working at once. */
export function rotateWebhookSecret(id: string, key: string) {
  return callApi(() =>
    api.POST("/v1/webhooks/{id}/rotate-secret", { params: { path: { id }, header: idem(key) } }),
  );
}

/** POST /v1/webhooks/{id}/test. Sends one synthetic event and returns the delivery result. */
export function testWebhook(id: string, eventType: string | undefined) {
  return callApi(() =>
    api.POST("/v1/webhooks/{id}/test", { params: { path: { id } }, body: { event_type: eventType } }),
  );
}
