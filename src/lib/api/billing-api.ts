import type { Money, UsageAlertSettingsUpdate } from "@zerpto/sdk";
import { callApi } from "./result";
import { sdk } from "./sdk";

/**
 * POST /v1/billing/trial. Starts the 30-day trial (every feature, up to 3 seats, no card). Needs a
 * verified phone (`phoneVerified` on `/auth/me`) and a person who never had a trial.
 */
export function startTrial(idempotencyKey: string) {
  return callApi(() => sdk.billing.startTrial({ idempotencyKey: idempotencyKey }));
}

/**
 * POST /v1/billing/subscription. Buys `seats` (at least the seats in use) and returns the first
 * invoice, due now: nothing activates until it is paid. Credit is applied to it first.
 */
export function subscribe(seats: number, idempotencyKey: string) {
  return callApi(() =>
    sdk.billing.createSubscription({
      idempotencyKey: idempotencyKey,
      subscribeInput: { seats: seats },
    }),
  );
}

/**
 * POST /v1/billing/seat-additions. Returns a prorated `seat_addition` invoice; the seats activate
 * once it is paid, and it expires unpaid after 24 hours.
 */
export function addSeats(seats: number, idempotencyKey: string) {
  return callApi(() =>
    sdk.billing.addSeats({ idempotencyKey: idempotencyKey, seatAdditionInput: { seats: seats } }),
  );
}

/** PATCH /v1/billing/subscription. Seats to bill from the next renewal; `null` clears it. */
export function scheduleSeats(scheduledSeats: number | null) {
  return callApi(() =>
    sdk.billing.updateSubscription({ subscriptionUpdate: { scheduledSeats: scheduledSeats } }),
  );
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

/**
 * POST /v1/billing/credit/top-ups. Returns a Xendit payment page; the balance goes up when the
 * webhook confirms the payment. Xendit sends the person back to billing with `?topup=`.
 */
export function topUpCredit(amount: Money, idempotencyKey: string) {
  const returnUrl = `${window.location.origin}/settings/billing`;
  return callApi(() =>
    sdk.billing.createCreditTopUp({
      idempotencyKey: idempotencyKey,
      creditTopUpInput: {
        amount: amount,
        successUrl: `${returnUrl}?topup=success`,
        cancelUrl: `${returnUrl}?topup=cancelled`,
      },
    }),
  );
}

/** POST /v1/billing/credit/refunds. Sends the whole balance back through Xendit (owner only). */
export function refundCredit(idempotencyKey: string) {
  return callApi(() => sdk.billing.createCreditRefund({ idempotencyKey: idempotencyKey }));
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
