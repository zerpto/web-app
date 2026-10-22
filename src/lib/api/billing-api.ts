import type { SubscribeInput, SubscriptionUpdate, UsageAlertSettingsUpdate } from "@zerpto/sdk";
import { callApi } from "./result";
import { sdk } from "./sdk";

export type BillingCycle = SubscribeInput["billingCycle"];

/**
 * POST /v1/billing/subscription. Starts the subscription as `trialing` (usable straight away) and
 * creates its first invoice, which falls due when the trial ends.
 */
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

/** PATCH /v1/billing/subscription. Only the fields passed are changed; a dearer change creates an invoice. */
export function updateSubscription(body: SubscriptionUpdate) {
  return callApi(() => sdk.billing.updateSubscription({ subscriptionUpdate: body }));
}

/** DELETE /v1/billing/subscription. Access continues until `current_period_end`; repeating it is harmless. */
export function cancelSubscription(idempotencyKey: string) {
  return callApi(() => sdk.billing.cancelSubscription({ idempotencyKey: idempotencyKey }));
}

/**
 * POST /v1/billing/checkout. Returns a Xendit-hosted payment page where the person picks the
 * method (and may save an e-wallet or card for renewals). Xendit sends them back to the invoice
 * page with `?checkout=success` or `?checkout=cancelled`; that redirect is only a hint, the
 * webhook decides "paid".
 */
export function createCheckout(invoiceId: string, idempotencyKey: string) {
  const returnUrl = `${window.location.origin}/settings/billing/invoices/${encodeURIComponent(invoiceId)}`;
  return callApi(() =>
    sdk.billing.createCheckout({
      idempotencyKey: idempotencyKey,
      checkoutInput: {
        invoiceId: invoiceId,
        successUrl: `${returnUrl}?checkout=success`,
        cancelUrl: `${returnUrl}?checkout=cancelled`,
      },
    }),
  );
}

/** DELETE /v1/billing/payment-methods/{id}. The next newest active method takes over renewals. */
export function deletePaymentMethod(id: string) {
  return callApi(() => sdk.billing.deletePaymentMethod({ id }));
}

/**
 * Only follow http(s) payment URLs (never `javascript:` and the like), and plain http only
 * in development, where the mock gateway runs on localhost.
 */
export function isSafePaymentUrl(url: string) {
  try {
    const { protocol } = new URL(url);
    return (
      protocol === "https:" || (protocol === "http:" && process.env.NODE_ENV === "development")
    );
  } catch {
    return false;
  }
}

/** POST /v1/billing/api-plan. Upgrades apply now; downgrades at the end of the period. */
export function changeApiPlan(planId: string, idempotencyKey: string) {
  return callApi(() =>
    sdk.api.changeApiPlan({
      idempotencyKey: idempotencyKey,
      apiPlanChangeInput: { planId: planId },
    }),
  );
}

/** PATCH /v1/billing/usage-alerts. Only the fields passed are changed. */
export function updateUsageAlerts(body: UsageAlertSettingsUpdate) {
  return callApi(() => sdk.api.updateUsageAlerts({ usageAlertSettingsUpdate: body }));
}
