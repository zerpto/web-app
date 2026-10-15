import type { CheckoutInput, SubscribeInput, SubscriptionUpdate, UsageAlertSettingsUpdate } from "@zerpto/sdk";
import { callApi } from "./result";
import { sdk } from "./sdk";

export type BillingCycle = SubscribeInput["billingCycle"];
export type PaymentMethod = NonNullable<CheckoutInput["paymentMethod"]>;

/** POST /v1/billing/subscription. Creates the subscription and its first (open) invoice. */
export function subscribe(
  body: { plan: string; billingCycle: BillingCycle; seats?: number },
  idempotencyKey: string,
) {
  return callApi(() =>
    sdk.billing.createSubscription({
      idempotencyKey: idempotencyKey,
      subscribeInput: { plan: body.plan, billingCycle: body.billingCycle, seats: body.seats },
    }),
  );
}

/** PATCH /v1/billing/subscription. Only the fields passed are changed. */
export function updateSubscription(body: SubscriptionUpdate) {
  return callApi(() => sdk.billing.updateSubscription({ subscriptionUpdate: body }));
}

/** POST /v1/billing/subscription/cancel. Access continues until `current_period_end`. */
export function cancelSubscription(idempotencyKey: string) {
  return callApi(() => sdk.billing.cancelSubscription({ idempotencyKey: idempotencyKey }));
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
    sdk.billing.createCheckout({
      idempotencyKey: idempotencyKey,
      checkoutInput: {
        invoiceId: invoiceId,
        paymentMethod: paymentMethod,
        successUrl: `${returnUrl}?checkout=success`,
        failureUrl: `${returnUrl}?checkout=failed`,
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
    sdk.billing.listBillingInvoices({ perPage: 10 }),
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
    sdk.billing.changeApiPlan({
      idempotencyKey: idempotencyKey,
      apiPlanChangeInput: { planId: planId },
    }),
  );
}

/** PATCH /v1/billing/usage-alerts. Only the fields passed are changed. */
export function updateUsageAlerts(body: UsageAlertSettingsUpdate) {
  return callApi(() => sdk.billing.updateUsageAlerts({ usageAlertSettingsUpdate: body }));
}
