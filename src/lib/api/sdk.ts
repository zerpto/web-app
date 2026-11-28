import {
  AccountsApi,
  CreditNotesApi,
  ExpensesApi,
  GoodsReceiptApi,
  InvoiceApi,
  PaymentApi,
  PurchaseBillApi,
  ReturnApi,
  CustomerInvoiceApi,
  CustomerPaymentApi,
  AdjustmentsApi,
  TransfersApi,
  APIApi,
  APIKeysApi,
  ApprovalsApi,
  CustomersApi,
  ProductItemsApi,
  RegionsApi,
  TaxAndCurrenciesApi,
  VendorsApi,
  AuthenticationApi,
  CashAccountApi,
  CreditCardApi,
  CreditCardPaymentApi,
  CashTransferApi,
  IncomeApi,
  BankReconciliationApi,
  StatementsApi,
  BillingApi,
  Configuration,
  type ConfigurationParameters,
  AssetsApi,
  CategoriesApi,
  DepreciationApi,
  ForgotPasswordApi,
  GeneralLedgerApi,
  JournalApi,
  InventoryApi,
  NotificationsApi,
  PricingApi,
  PlatformApi,
  OrdersApi,
  PurchasingApi,
  RFQApi,
  ReportsApi,
  ResponseError,
  RolesAndPermissionsApi,
  SalesApi,
  SalesOrdersApi,
  QuotationsApi,
  DeliveriesApi,
  TaxApi,
  TenantsApi,
  UsersApi,
  WarehousesApi,
  WebhooksApi,
  type Middleware,
} from "@zerpto/sdk";
import { clearSession, getSession, saveTokens, type Session } from "@/lib/auth/token-store";
import { runtimeEnv } from "@/lib/runtime-env";
import { ExtensionRegistryApi, ExtensionsApi } from "./extensions-client";

/**
 * `basePath` is a getter, so the address is read at each call: it is only known at run time (don't
 * spread this object, which would read it once).
 */
function apiConfiguration(options: ConfigurationParameters = {}) {
  return new Configuration({
    ...options,
    get basePath() {
      return runtimeEnv().apiBaseUrl;
    },
  });
}

/** Refresh slightly before expiry so requests don't race the deadline. */
const EXPIRY_LEEWAY_MS = 30_000;

/** Operations with `security: []` in the spec: never send or refresh a token for these. */
const PUBLIC_PATHS = new Set<string>([
  "/v1/ref/health",
  "/v1/auth/sign-up",
  "/v1/auth/verify-email",
  "/v1/auth/sign-in",
  "/v1/auth/google",
  "/v1/auth/refresh",
  "/v1/auth/reset-password",
  "/v1/auth/accept-invite",
  "/v1/billing/pricing",
  "/v1/billing/features",
]);

/** No auth middleware: used for the refresh call itself. */
const bareAuth = new AuthenticationApi(apiConfiguration());

let refreshInFlight: Promise<Session | null> | null = null;

/**
 * Exchanges the refresh token for a new pair. Refresh tokens are single-use and reusing one
 * revokes the whole session, so this runs once at a time: across requests (shared promise)
 * and across tabs (Web Locks). Returns `null` when the session can't be renewed.
 */
function refreshSession(staleRefreshToken: string): Promise<Session | null> {
  refreshInFlight ??= withRefreshLock(async () => {
    const current = getSession();
    if (!current) return null;
    // Another tab or request already rotated the tokens while we waited for the lock.
    if (current.refreshToken !== staleRefreshToken) return current;

    try {
      const { data } = await bareAuth.refreshToken({
        refreshInput: { refreshToken: current.refreshToken },
      });
      saveTokens(data);
      return getSession();
    } catch (cause) {
      // Rejected: the refresh token is dead. Keep it on transient failures (429, 5xx).
      if (cause instanceof ResponseError && [400, 401].includes(cause.response.status)) {
        clearSession("expired");
      }
      return null; // Otherwise a network error: keep the session and let the caller fail.
    }
  }).finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}

function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  return typeof navigator !== "undefined" && navigator.locks
    ? // Resolves to the task's own result; lib.dom types it as Promise<Promise<T>>.
      (navigator.locks.request("zerpto-token-refresh", task) as Promise<T>)
    : task();
}

/**
 * 401s that are business errors, not session problems: change-password answers 401 for a wrong
 * *current* password, and refreshing or signing out would be wrong. The API sends no error code,
 * so these are told apart by the call; its expired tokens are renewed ahead of time in `pre`.
 */
const NON_SESSION_401_PATHS = new Set(["/v1/auth/password"]);

function isSessionFailure(response: Response, url: string) {
  return response.status === 401 && !NON_SESSION_401_PATHS.has(pathOf(url));
}

const pathOf = (url: string) => new URL(url).pathname;

function bearer(init: RequestInit): string | undefined {
  const headers = init.headers as Record<string, string> | undefined;
  return headers?.Authorization?.replace(/^Bearer /, "");
}

const withToken = (init: RequestInit, token: string): RequestInit => ({
  ...init,
  headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${token}` },
});

const authMiddleware: Middleware = {
  async pre({ url, init }) {
    if (PUBLIC_PATHS.has(pathOf(url))) return;

    let session = getSession();
    if (!session) return;
    if (session.expiresAt - EXPIRY_LEEWAY_MS <= Date.now()) {
      session = (await refreshSession(session.refreshToken)) ?? session;
    }
    return { url, init: withToken(init, session.accessToken) };
  },

  async post({ fetch, url, init, response }) {
    const usedToken = bearer(init);
    if (!usedToken || !isSessionFailure(response, url)) return;

    const session = getSession();
    if (!session) return;

    const fresh =
      usedToken === session.accessToken ? await refreshSession(session.refreshToken) : session;
    if (!fresh) return;

    const retried = await fetch(url, withToken(init, fresh.accessToken));
    if (isSessionFailure(retried, url)) clearSession("expired");
    return retried;
  },
};

/**
 * `fetch` with the same token attaching, renewal and 401 retry as the SDK clients, for callers
 * outside the SDK (extensions, through `extension-fetch.ts`, which checks the URL first).
 */
export async function authorizedFetch(url: string, init: RequestInit): Promise<Response> {
  const send: typeof fetch = (input, options) => fetch(input, options);
  const request = (await authMiddleware.pre!({ fetch: send, url, init })) || { url, init };
  const response = await send(request.url, request.init);
  const context = { fetch: send, url: request.url, init: request.init, response };
  return (await authMiddleware.post!(context)) || response;
}

const configuration = apiConfiguration({ middleware: [authMiddleware] });

/**
 * The generated SDK (`pnpm sdk:gen`), one client per API tag. Runs in the browser and calls the
 * API directly, so every request shows up in DevTools. Success bodies are `{ data, meta }`:
 * wrap calls in `callApi` / `queryApi` (`result.ts`) to get the record or list back.
 */
export const sdk = {
  authentication: new AuthenticationApi(configuration),
  forgotPassword: new ForgotPasswordApi(configuration),
  tenants: new TenantsApi(configuration),
  platform: new PlatformApi(configuration),
  users: new UsersApi(configuration),
  roles: new RolesAndPermissionsApi(configuration),
  /** Local until the SDK has it, see `extensions-client.ts`. */
  extensions: new ExtensionsApi(configuration),
  /**
   * The platform operator's calls. No auth middleware and no cookies: the user's token isn't sent,
   * and a 401 neither renews nor ends the session.
   * PLATFORM_KEY disabled for now: their only credential, `X-Platform-Key`, isn't sent.
   */
  extensionRegistry: new ExtensionRegistryApi(apiConfiguration({ credentials: "omit" })),
  apiKeys: new APIKeysApi(configuration),
  api: new APIApi(configuration),
  pricing: new PricingApi(configuration),
  billing: new BillingApi(configuration),
  customers: new CustomersApi(configuration),
  vendors: new VendorsApi(configuration),
  items: new ProductItemsApi(configuration),
  taxAndCurrencies: new TaxAndCurrenciesApi(configuration),
  regions: new RegionsApi(configuration),
  generalLedger: new GeneralLedgerApi(configuration),
  accounts: new AccountsApi(configuration),
  journal: new JournalApi(configuration),
  customerInvoices: new CustomerInvoiceApi(configuration),
  customerPayments: new CustomerPaymentApi(configuration),
  apInvoices: new InvoiceApi(configuration),
  apPayments: new PaymentApi(configuration),
  apCreditNotes: new CreditNotesApi(configuration),
  purchaseBills: new PurchaseBillApi(configuration),
  goodsReceipts: new GoodsReceiptApi(configuration),
  expenses: new ExpensesApi(configuration),
  income: new IncomeApi(configuration),
  returns: new ReturnApi(configuration),
  reports: new ReportsApi(configuration),
  notifications: new NotificationsApi(configuration),
  bank: new BankReconciliationApi(configuration),
  cashAccounts: new CashAccountApi(configuration),
  creditCards: new CreditCardApi(configuration),
  creditCardPayments: new CreditCardPaymentApi(configuration),
  cashTransfers: new CashTransferApi(configuration),
  statements: new StatementsApi(configuration),
  webhooks: new WebhooksApi(configuration),
  orders: new OrdersApi(configuration),
  purchasing: new PurchasingApi(configuration),
  rfq: new RFQApi(configuration),
  sales: new SalesApi(configuration),
  salesOrders: new SalesOrdersApi(configuration),
  quotations: new QuotationsApi(configuration),
  deliveries: new DeliveriesApi(configuration),
  inventory: new InventoryApi(configuration),
  adjustments: new AdjustmentsApi(configuration),
  transfers: new TransfersApi(configuration),
  warehouses: new WarehousesApi(configuration),
  approvals: new ApprovalsApi(configuration),
  tax: new TaxApi(configuration),
  assets: new AssetsApi(configuration),
  assetCategories: new CategoriesApi(configuration),
  depreciation: new DepreciationApi(configuration),
};
