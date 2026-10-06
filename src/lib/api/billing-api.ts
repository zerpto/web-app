import { api } from "./client";
import { callApi } from "./result";
import type { components } from "./schema";

type Schemas = components["schemas"];
export type BillingCycle = Schemas["SubscribeInput"]["billing_cycle"];
export type PaymentMethod = NonNullable<Schemas["CheckoutInput"]["payment_method"]>;

/** POST /v1/billing/subscription. Creates the subscription and its first (open) invoice. */
export function subscribe(
  body: { plan: string; billingCycle: BillingCycle; seats?: number },
  idempotencyKey: string,
) {
  return callApi(() =>
    api.POST("/v1/billing/subscription", {
      params: { header: { "Idempotency-Key": idempotencyKey } },
      body: { plan: body.plan, billing_cycle: body.billingCycle, seats: body.seats },
    }),
  );
}

/** PATCH /v1/billing/subscription. Only the fields passed are changed. */
export function updateSubscription(body: Schemas["SubscriptionUpdate"]) {
  return callApi(() => api.PATCH("/v1/billing/subscription", { body }));
}

/** POST /v1/billing/subscription/cancel. Access continues until `current_period_end`. */
export function cancelSubscription(idempotencyKey: string) {
  return callApi(() =>
    api.POST("/v1/billing/subscription/cancel", {
      params: { header: { "Idempotency-Key": idempotencyKey } },
    }),
  );
}

/**
 * POST /v1/billing/checkout. The gateway sends the customer back to the invoice page with
 * `?checkout=success|failed`; that redirect is only a hint, the webhook decides "paid".
 */
export function createCheckout(
  invoiceId: string,
  paymentMethod: PaymentMethod | undefined,
  idempotencyKey: string,
) {
  const returnUrl = `${window.location.origin}/settings/billing/invoices/${encodeURIComponent(invoiceId)}`;
  return callApi(() =>
    api.POST("/v1/billing/checkout", {
      params: { header: { "Idempotency-Key": idempotencyKey } },
      body: {
        invoice_id: invoiceId,
        payment_method: paymentMethod,
        success_url: `${returnUrl}?checkout=success`,
        failure_url: `${returnUrl}?checkout=failed`,
      },
    }),
  );
}

/**
 * The newest open invoice, e.g. the one `subscribe` just created (the subscription response
 * doesn't carry its id). Invoices are listed newest first.
 */
export async function findOpenInvoice() {
  const result = await callApi(() =>
    api.GET("/v1/billing/invoices", { params: { query: { limit: 10 } } }),
  );
  if (!result.ok) return null;
  return result.data.data.find((invoice) => invoice.status === "open") ?? null;
}

/**
 * Only follow http(s) payment URLs (never `javascript:` and the like), and plain http only
 * in development, where the mock gateway runs on localhost.
 */
export function isSafePaymentUrl(url: string) {
  try {
    const { protocol } = new URL(url);
    return protocol === "https:" || (protocol === "http:" && process.env.NODE_ENV === "development");
  } catch {
    return false;
  }
}

/** POST /v1/billing/api-plan. Upgrades apply now; downgrades at the end of the period. */
export function changeApiPlan(planId: string, idempotencyKey: string) {
  return callApi(() =>
    api.POST("/v1/billing/api-plan", {
      params: { header: { "Idempotency-Key": idempotencyKey } },
      body: { plan_id: planId },
    }),
  );
}

/** PATCH /v1/billing/usage-alerts. Only the fields passed are changed. */
export function updateUsageAlerts(body: Schemas["UsageAlertSettingsUpdate"]) {
  return callApi(() => api.PATCH("/v1/billing/usage-alerts", { body }));
}
