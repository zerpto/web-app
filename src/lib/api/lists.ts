import { sdk } from "./sdk";

/**
 * Every paginated list the app can load, keyed by its API path. `useCursorList` calls these.
 * Add a line here (and in `CURSOR_PATHS` for `?cursor=&limit=` lists) to list another resource.
 */
export const LISTS = {
  "/v1/users": sdk.users.listUsers.bind(sdk.users),
  "/v1/roles": sdk.roles.listRoles.bind(sdk.roles),
  "/v1/api-keys": sdk.apiKeys.listApiKeys.bind(sdk.apiKeys),
  "/v1/regions": sdk.regions.listRegions.bind(sdk.regions),
  "/v1/billing/invoices": sdk.billing.listBillingInvoices.bind(sdk.billing),
  "/v1/billing/payments": sdk.billing.listBillingPayments.bind(sdk.billing),
  "/v1/billing/payment-methods": sdk.billing.listPaymentMethods.bind(sdk.billing),
  "/v1/customers": sdk.customers.listCustomers.bind(sdk.customers),
  "/v1/vendors": sdk.vendors.listVendors.bind(sdk.vendors),
  "/v1/items": sdk.items.listItems.bind(sdk.items),
  "/v1/tax-rates": sdk.taxAndCurrencies.listTaxRates.bind(sdk.taxAndCurrencies),
  "/v1/accounts": sdk.generalLedger.listAccounts.bind(sdk.generalLedger),
  "/v1/gl/journal-entries": sdk.generalLedger.listJournalEntries.bind(sdk.generalLedger),
  "/v1/gl/periods": sdk.generalLedger.listPeriods.bind(sdk.generalLedger),
  "/v1/ar/invoices": sdk.receivable.listArInvoices.bind(sdk.receivable),
  "/v1/ar/payments": sdk.receivable.listArPayments.bind(sdk.receivable),
  "/v1/ap/invoices": sdk.payable.listApInvoices.bind(sdk.payable),
  "/v1/ap/payments": sdk.payable.listApPayments.bind(sdk.payable),
  "/v1/bank/accounts": sdk.bank.listBankAccounts.bind(sdk.bank),
  "/v1/bank/statements/{id}/lines": sdk.bank.listBankStatementLines.bind(sdk.bank),
  "/v1/bank/reconciliations": sdk.bank.listBankReconciliations.bind(sdk.bank),
  "/v1/webhooks": sdk.webhooks.listWebhooks.bind(sdk.webhooks),
  "/v1/webhooks/{id}/deliveries": sdk.webhooks.listWebhookDeliveries.bind(sdk.webhooks),
  "/v1/webhook-event-types": sdk.webhooks.listWebhookEventTypes.bind(sdk.webhooks),
  "/v1/purchasing/orders": sdk.purchasing.listPurchaseOrders.bind(sdk.purchasing),
  "/v1/purchasing/returns": sdk.purchasing.listPurchaseReturns.bind(sdk.purchasing),
  "/v1/purchasing/receipts": sdk.purchasing.listGoodsReceipts.bind(sdk.purchasing),
  "/v1/ap/credit-notes": sdk.payable.listApCreditNotes.bind(sdk.payable),
  "/v1/sales/quotations": sdk.sales.listQuotations.bind(sdk.sales),
  "/v1/sales/orders": sdk.sales.listSalesOrders.bind(sdk.sales),
  "/v1/sales/deliveries": sdk.sales.listDeliveries.bind(sdk.sales),
  "/v1/inventory/warehouses": sdk.inventory.listWarehouses.bind(sdk.inventory),
  "/v1/inventory/stock": sdk.inventory.listStock.bind(sdk.inventory),
  "/v1/inventory/movements": sdk.inventory.listStockMovements.bind(sdk.inventory),
  "/v1/inventory/adjustments": sdk.inventory.listStockAdjustments.bind(sdk.inventory),
  "/v1/inventory/transfers": sdk.inventory.listStockTransfers.bind(sdk.inventory),
  "/v1/approval-rules": sdk.approvals.listApprovalRules.bind(sdk.approvals),
  "/v1/approvals": sdk.approvals.listApprovals.bind(sdk.approvals),
  "/v1/tax/invoices": sdk.tax.listTaxInvoices.bind(sdk.tax),
  "/v1/tax/withholdings": sdk.tax.listTaxWithholdings.bind(sdk.tax),
  "/v1/assets/categories": sdk.assets.listAssetCategories.bind(sdk.assets),
  "/v1/assets": sdk.assets.listAssets.bind(sdk.assets),
  "/v1/billing/usage/history": sdk.api.listBillingUsageHistory.bind(sdk.api),
  "/v1/billing/api-plans": sdk.api.listApiPlans.bind(sdk.api),
} as const;

/** The few lists the spec paginates with `?cursor=&limit=`; every other list uses `?page=&perPage=`. */
export const CURSOR_PATHS = new Set<string>([
  "/v1/gl/journal-entries",
  "/v1/bank/statements/{id}/lines",
  "/v1/webhooks/{id}/deliveries",
  "/v1/inventory/movements",
]);
