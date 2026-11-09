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
  "/v1/billing/credit/ledger": sdk.billing.listCreditEntries.bind(sdk.billing),
  "/v1/billing/credit/refunds": sdk.billing.listCreditRefunds.bind(sdk.billing),
  "/v1/customers": sdk.customers.listCustomers.bind(sdk.customers),
  "/v1/vendors": sdk.vendors.listVendors.bind(sdk.vendors),
  "/v1/items": sdk.items.listItems.bind(sdk.items),
  "/v1/tax-rates": sdk.taxAndCurrencies.listTaxRates.bind(sdk.taxAndCurrencies),
  "/v1/accounts": sdk.accounts.listAccounts.bind(sdk.accounts),
  "/v1/gl/journal-entries": sdk.journal.listJournalEntries.bind(sdk.journal),
  "/v1/gl/periods": sdk.generalLedger.listPeriods.bind(sdk.generalLedger),
  "/v1/ar/invoices": sdk.customerInvoices.listArInvoices.bind(sdk.customerInvoices),
  "/v1/ar/payments": sdk.customerPayments.listArPayments.bind(sdk.customerPayments),
  "/v1/ap/invoices": sdk.apInvoices.listApInvoices.bind(sdk.apInvoices),
  "/v1/ap/payments": sdk.apPayments.listApPayments.bind(sdk.apPayments),
  "/v1/expenses": sdk.expenses.listExpenses.bind(sdk.expenses),
  "/v1/income": sdk.income.listIncomes.bind(sdk.income),
  "/v1/cash/accounts": sdk.cashAccounts.listCashAccounts.bind(sdk.cashAccounts),
  "/v1/credit-cards/payments": sdk.creditCardPayments.listCreditCardPayments.bind(
    sdk.creditCardPayments,
  ),
  "/v1/credit-cards": sdk.creditCards.listCreditCards.bind(sdk.creditCards),
  "/v1/cash/transfers": sdk.cashTransfers.listCashTransfers.bind(sdk.cashTransfers),
  "/v1/bank/statements/{id}/lines": sdk.statements.listBankStatementLines.bind(sdk.statements),
  "/v1/bank/reconciliations": sdk.bank.listBankReconciliations.bind(sdk.bank),
  "/v1/webhooks": sdk.webhooks.listWebhooks.bind(sdk.webhooks),
  "/v1/webhooks/{id}/deliveries": sdk.webhooks.listWebhookDeliveries.bind(sdk.webhooks),
  "/v1/webhook-event-types": sdk.webhooks.listWebhookEventTypes.bind(sdk.webhooks),
  "/v1/purchasing/orders": sdk.orders.listPurchaseOrders.bind(sdk.orders),
  "/v1/purchasing/returns": sdk.returns.listPurchaseReturns.bind(sdk.returns),
  "/v1/purchasing/receipts": sdk.goodsReceipts.listGoodsReceipts.bind(sdk.goodsReceipts),
  "/v1/ap/credit-notes": sdk.apCreditNotes.listApCreditNotes.bind(sdk.apCreditNotes),
  "/v1/sales/quotations": sdk.quotations.listQuotations.bind(sdk.quotations),
  "/v1/sales/orders": sdk.salesOrders.listSalesOrders.bind(sdk.salesOrders),
  "/v1/sales/deliveries": sdk.deliveries.listDeliveries.bind(sdk.deliveries),
  "/v1/inventory/warehouses": sdk.warehouses.listWarehouses.bind(sdk.warehouses),
  "/v1/inventory/stock": sdk.inventory.listStock.bind(sdk.inventory),
  "/v1/inventory/movements": sdk.inventory.listStockMovements.bind(sdk.inventory),
  "/v1/inventory/adjustments": sdk.adjustments.listStockAdjustments.bind(sdk.adjustments),
  "/v1/inventory/transfers": sdk.transfers.listStockTransfers.bind(sdk.transfers),
  "/v1/approval-rules": sdk.approvals.listApprovalRules.bind(sdk.approvals),
  "/v1/approvals": sdk.approvals.listApprovals.bind(sdk.approvals),
  "/v1/tax/invoices": sdk.tax.listTaxInvoices.bind(sdk.tax),
  "/v1/tax/withholdings": sdk.tax.listTaxWithholdings.bind(sdk.tax),
  "/v1/assets/categories": sdk.assetCategories.listAssetCategories.bind(sdk.assetCategories),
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
