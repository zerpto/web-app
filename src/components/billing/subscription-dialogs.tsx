"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRightIcon, CheckCircleIcon } from "@heroicons/react/20/solid";
import {
  BanknotesIcon,
  ChatBubbleLeftEllipsisIcon,
  DevicePhoneMobileIcon,
  MinusCircleIcon,
  PlusCircleIcon,
  RocketLaunchIcon,
  SparklesIcon,
} from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import Decimal from "decimal.js";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { StepperField } from "@/components/ui/stepper-field";
import { TextField } from "@/components/ui/text-field";
import {
  addSeats,
  isSafePaymentUrl,
  scheduleSeats,
  startTrial,
  subscribe,
  topUpCredit,
} from "@/lib/api/billing-api";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { sendPhoneCode, verifyPhoneCode } from "@/lib/auth/auth-api";
import { prorateSeats, seatsTotal, TRIAL_DAYS, TRIAL_SEATS } from "@/lib/billing";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import {
  createPhoneCodeSchema,
  createPhoneSchema,
  createTopUpSchema,
  type PhoneCodeValues,
  type PhoneValues,
  type TopUpValues,
  toE164,
} from "@/lib/validations/billing";
import { type PayableInvoice, PayInvoiceDialog } from "./pay-invoice-dialog";
import {
  type BillingInvoiceDetail,
  invalidateBilling,
  type SeatPrice,
  SUBSCRIPTION_KEY,
  type Subscription,
  useCreditBalance,
  useMe,
} from "./shared";
import { VolumeHint } from "./contact-sales";

/**
 * Pays an invoice that was just created (first subscription, seat addition). When the credit
 * already covered all of it there is nothing to pay, so it only says so.
 */
export function usePayFlow() {
  const t = useTranslations("billing");
  const [paying, setPaying] = useState<PayableInvoice | null>(null);
  return {
    pay: (invoice: PayableInvoice) => {
      if (new Decimal(invoice.amountDue.amount).gt(0)) setPaying(invoice);
      else toast.success(t("pay.coveredByCredit", { number: invoice.number }));
    },
    dialog: <PayInvoiceDialog key={paying?.id} invoice={paying} onClose={() => setPaying(null)} />,
  };
}

/* ------------------------------------------------------------------------------------------ */
/* Free trial                                                                                  */
/* ------------------------------------------------------------------------------------------ */

/**
 * POST /v1/billing/trial, after verifying a phone number (POST /v1/auth/phone/code and /verify)
 * when `/auth/me` says it isn't yet. Mount only while open, so each opening starts fresh.
 */
export function StartTrialDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations("billing.trial");
  const me = useMe();
  // The number the code was sent to (E.164), and how.
  const [sent, setSent] = useState<{ phone: string; channel: PhoneValues["channel"] } | null>(null);
  const [busy, setBusy] = useState(false);
  const verified = me.data?.phoneVerified ?? false;
  const step = verified ? "confirm" : sent ? "code" : "phone";

  return (
    <Dialog
      open
      onClose={busy ? () => {} : onClose}
      icon={step === "confirm" ? SparklesIcon : DevicePhoneMobileIcon}
      title={t("title", { days: TRIAL_DAYS })}
      description={step === "confirm" ? t("description") : t("phoneDescription")}
    >
      {!me.data ? (
        <div
          aria-busy="true"
          className="h-32 animate-pulse rounded-xl bg-zinc-100 dark:bg-white/5"
        />
      ) : step === "phone" ? (
        <PhoneStep onSent={setSent} onCancel={onClose} onBusy={setBusy} />
      ) : step === "code" && sent ? (
        <CodeStep
          sent={sent}
          onChangeNumber={() => setSent(null)}
          onCancel={onClose}
          onBusy={setBusy}
        />
      ) : (
        <ConfirmTrialStep onDone={onClose} onCancel={onClose} onBusy={setBusy} />
      )}
    </Dialog>
  );
}

function StepDots({ step }: { step: 1 | 2 | 3 }) {
  const t = useTranslations("billing.trial");
  return (
    <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
      {t("step", { step, total: 3 })}
    </p>
  );
}

function PhoneStep({
  onSent,
  onCancel,
  onBusy,
}: {
  onSent: (sent: { phone: string; channel: PhoneValues["channel"] }) => void;
  onCancel: () => void;
  onBusy: (busy: boolean) => void;
}) {
  const t = useTranslations("billing.trial");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createPhoneSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { phone: "", channel: "whatsapp" as PhoneValues["channel"] },
  });
  useEffect(() => onBusy(isSubmitting), [isSubmitting, onBusy]);

  async function onSubmit(values: PhoneValues) {
    setFormError(null);
    const phone = toE164(values.phone);
    if (!phone) return; // The schema already refused it.
    const result = await sendPhoneCode(phone, values.channel);
    if (!result.ok) {
      const message = errorMessage(result);
      if (result.code === "invalid_phone") setError("phone", { type: "server", message });
      else setFormError(message);
      return;
    }
    toast.success(t("codeSent"));
    onSent({ phone, channel: values.channel });
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <StepDots step={1} />
      {formError && <Alert>{formError}</Alert>}
      <TextField
        label={t("phone")}
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        placeholder={t("phonePlaceholder")}
        icon={DevicePhoneMobileIcon}
        hint={t("phoneHint")}
        error={errors.phone?.message}
        {...register("phone")}
      />
      <div className="space-y-1.5">
        <p className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">{t("channel")}</p>
        <Controller
          name="channel"
          control={control}
          render={({ field }) => (
            <SegmentedControl
              label={t("channel")}
              value={field.value}
              onChange={field.onChange}
              options={[
                { value: "whatsapp", label: t("channels.whatsapp") },
                { value: "sms", label: t("channels.sms") },
              ]}
            />
          )}
        />
      </div>
      <DialogActions>
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          {tc("cancel")}
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {t("sendCode")}
        </Button>
      </DialogActions>
    </form>
  );
}

const RESEND_AFTER_S = 30;

function CodeStep({
  sent,
  onChangeNumber,
  onCancel,
  onBusy,
}: {
  sent: { phone: string; channel: PhoneValues["channel"] };
  onChangeNumber: () => void;
  onCancel: () => void;
  onBusy: (busy: boolean) => void;
}) {
  const t = useTranslations("billing.trial");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [wait, setWait] = useState(RESEND_AFTER_S);
  const schema = useMemo(() => createPhoneCodeSchema(tv), [tv]);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { code: "" } });
  useEffect(() => onBusy(isSubmitting), [isSubmitting, onBusy]);

  // A short wait before "Resend", so a slow WhatsApp message isn't replaced straight away.
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function onSubmit(values: PhoneCodeValues) {
    setFormError(null);
    const result = await verifyPhoneCode(sent.phone, values.code);
    if (!result.ok) {
      const message = errorMessage(result);
      if (result.code === "invalid_code" || result.code === "code_expired") {
        setError("code", { type: "server", message }, { shouldFocus: true });
      } else setFormError(message);
      return;
    }
    // `phoneVerified` turns true, which moves the dialog to the last step.
    await queryClient.invalidateQueries({ queryKey: ["get", "/v1/auth/me"] });
    toast.success(t("verified"));
  }

  async function resend() {
    setResending(true);
    setFormError(null);
    const result = await sendPhoneCode(sent.phone, sent.channel);
    setResending(false);
    if (!result.ok) {
      setFormError(errorMessage(result));
      return;
    }
    setWait(RESEND_AFTER_S);
    toast.success(t("codeSent"));
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <StepDots step={2} />
      {formError && <Alert>{formError}</Alert>}
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        {t.rich("codeSentTo", {
          phone: sent.phone,
          channel: t(`channels.${sent.channel}`),
          strong: (chunks) => (
            <strong className="font-semibold text-zinc-900 dark:text-white">{chunks}</strong>
          ),
        })}{" "}
        <button
          type="button"
          onClick={onChangeNumber}
          className="hover:text-brand-700 dark:hover:text-brand-400 font-medium text-zinc-900 dark:text-white"
        >
          {t("changeNumber")}
        </button>
      </p>
      <TextField
        label={t("code")}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="123456"
        icon={ChatBubbleLeftEllipsisIcon}
        error={errors.code?.message}
        autoFocus
        {...register("code")}
      />
      <div className="text-sm">
        <Button variant="ghost" size="sm" onClick={resend} disabled={wait > 0} loading={resending}>
          {wait > 0 ? t("resendIn", { seconds: wait }) : t("resend")}
        </Button>
      </div>
      <DialogActions>
        <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
          {tc("cancel")}
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {t("verify")}
        </Button>
      </DialogActions>
    </form>
  );
}

function ConfirmTrialStep({
  onDone,
  onCancel,
  onBusy,
}: {
  onDone: () => void;
  onCancel: () => void;
  onBusy: (busy: boolean) => void;
}) {
  const t = useTranslations("billing.trial");
  const tc = useTranslations("common");
  const format = useFormatter();
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Fixed when the step opens; the API sets the real end (`trialEndsAt`).
  const [trialEnd] = useState(() => new Date(Date.now() + TRIAL_DAYS * 86_400_000));

  async function start() {
    setPending(true);
    onBusy(true);
    setError(null);
    const result = await startTrial(idempotencyKey);
    setPending(false);
    onBusy(false);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      // A stale `/auth/me` (verified elsewhere, or trial used in another workspace).
      if (result.code === "phone_not_verified" || result.code === "trial_used") {
        await queryClient.invalidateQueries({ queryKey: ["get", "/v1/auth/me"] });
      }
      if (result.code === "subscription_exists") {
        toast.info(errorMessage(result));
        await invalidateBilling(queryClient);
        onDone();
        return;
      }
      setError(errorMessage(result));
      return;
    }
    await invalidateBilling(queryClient);
    toast.success(
      t("started", {
        date: format.dateTime(result.data.trialEndsAt ?? trialEnd, { dateStyle: "medium" }),
      }),
    );
    onDone();
  }

  const points = [
    t("pointFeatures"),
    t("pointSeats", { seats: TRIAL_SEATS }),
    t("pointNoCard"),
    t("pointEnd", { date: format.dateTime(trialEnd, { dateStyle: "medium" }) }),
  ];

  return (
    <div className="space-y-4">
      <StepDots step={3} />
      {error && <Alert>{error}</Alert>}
      <ul className="space-y-2.5 text-sm text-zinc-700 dark:text-zinc-300">
        {points.map((point) => (
          <li key={point} className="flex gap-2.5">
            <CheckCircleIcon
              aria-hidden="true"
              className="text-accent-600 dark:text-accent-400 mt-0.5 size-4 shrink-0"
            />
            {point}
          </li>
        ))}
      </ul>
      <DialogActions>
        <Button variant="secondary" onClick={onCancel} disabled={pending}>
          {tc("cancel")}
        </Button>
        <Button onClick={start} loading={pending}>
          {t("submit")}
          {!pending && <ArrowRightIcon aria-hidden="true" className="size-4" />}
        </Button>
      </DialogActions>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Subscribe, add seats, schedule fewer seats                                                  */
/* ------------------------------------------------------------------------------------------ */

function SummaryRows({
  rows,
}: {
  rows: { label: string; value: React.ReactNode; strong?: boolean }[];
}) {
  return (
    <dl className="divide-y divide-zinc-200 rounded-xl bg-zinc-50 ring-1 ring-zinc-200 ring-inset dark:divide-white/10 dark:bg-white/5 dark:ring-white/10">
      {rows.map((row) => (
        <div
          key={row.label}
          className={clsx(
            "flex items-baseline justify-between gap-4 px-4",
            row.strong ? "py-3" : "py-2 text-sm",
          )}
        >
          <dt className="text-sm text-zinc-600 dark:text-zinc-400">{row.label}</dt>
          <dd
            className={clsx(
              "text-right tabular-nums",
              row.strong
                ? "text-xl font-semibold tracking-tight text-zinc-900 dark:text-white"
                : "font-medium text-zinc-900 dark:text-white",
            )}
          >
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** "Credit of Rp X is applied first", when there is any. */
function CreditNote() {
  const t = useTranslations("billing");
  const formatMoney = useFormatMoney();
  const { balance } = useCreditBalance();
  if (!balance || !new Decimal(balance.amount).gt(0)) return null;
  return (
    <Alert tone="info">
      {t("credit.appliedFirst", { amount: formatMoney(balance.amount, balance.currency) })}
    </Alert>
  );
}

/**
 * POST /v1/billing/subscription. The first invoice is due now and nothing activates until it is
 * paid, so the payment opens straight after (`onInvoice`). At least the seats in use.
 */
export function SubscribeDialog({
  subscription,
  price,
  onClose,
  onInvoice,
}: {
  subscription: Subscription;
  price: SeatPrice;
  onClose: () => void;
  onInvoice: (invoice: BillingInvoiceDetail) => void;
}) {
  const t = useTranslations("billing");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const formatMoney = useFormatMoney();
  const queryClient = useQueryClient();
  const minSeats = Math.max(1, subscription.occupiedSeats);
  const [seats, setSeats] = useState(minSeats);
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function changeSeats(next: number) {
    setSeats(next);
    setIdempotencyKey(newIdempotencyKey()); // Different body, different request.
  }

  async function submit() {
    setPending(true);
    setError(null);
    const result = await subscribe(seats, idempotencyKey);
    setPending(false);

    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      // An unpaid first invoice already exists, or someone subscribed in another tab: the billing
      // page shows what's there.
      if (result.code === "invoice_pending" || result.code === "subscription_exists") {
        toast.info(errorMessage(result));
        await invalidateBilling(queryClient);
        onClose();
        return;
      }
      if (result.code === "seats_below_occupied") {
        await queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_KEY });
      }
      setError(errorMessage(result));
      return;
    }

    await invalidateBilling(queryClient);
    onClose();
    onInvoice(result.data);
  }

  return (
    <Dialog
      open
      onClose={pending ? () => {} : onClose}
      icon={RocketLaunchIcon}
      title={t("subscribe.title")}
      description={t("subscribe.description")}
    >
      <div className="space-y-5">
        {error && <Alert>{error}</Alert>}

        <StepperField
          label={t("subscribe.seats")}
          value={seats}
          onChange={changeSeats}
          min={minSeats}
          hint={t("subscribe.seatsHint", { occupied: subscription.occupiedSeats })}
        />
        <VolumeHint seats={seats} />

        <SummaryRows
          rows={[
            {
              label: t("subscribe.pricePerSeat"),
              value: `${formatMoney(price.seatPrice, price.currency)} ${t("perSeatMonth")}`,
            },
            {
              label: t("subscribe.dueNow"),
              value: formatMoney(seatsTotal(price, seats), price.currency),
              strong: true,
            },
          ]}
        />
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("subscribe.note")}</p>
        <CreditNote />

        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            {tc("cancel")}
          </Button>
          <Button onClick={submit} loading={pending}>
            {pending ? t("subscribe.submitting") : t("subscribe.submit")}
            {!pending && <ArrowRightIcon aria-hidden="true" className="size-4" />}
          </Button>
        </DialogActions>
      </div>
    </Dialog>
  );
}

/**
 * POST /v1/billing/seat-additions. Charged now for the days left in the period (estimated here,
 * exact on the invoice); the seats activate once it is paid.
 */
export function AddSeatsDialog({
  subscription,
  price,
  onClose,
  onInvoice,
}: {
  subscription: Subscription;
  price: SeatPrice;
  onClose: () => void;
  onInvoice: (invoice: BillingInvoiceDetail) => void;
}) {
  const t = useTranslations("billing");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const queryClient = useQueryClient();
  const [seats, setSeats] = useState(1);
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { currentPeriodStart: start, currentPeriodEnd: end } = subscription;
  const estimate = start && end ? prorateSeats(price, seats, start, end) : null;

  function changeSeats(next: number) {
    setSeats(next);
    setIdempotencyKey(newIdempotencyKey());
  }

  async function submit() {
    setPending(true);
    setError(null);
    const result = await addSeats(seats, idempotencyKey);
    setPending(false);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setError(errorMessage(result));
      return;
    }
    await invalidateBilling(queryClient);
    onClose();
    onInvoice(result.data);
  }

  return (
    <Dialog
      open
      onClose={pending ? () => {} : onClose}
      icon={PlusCircleIcon}
      title={t("addSeats.title")}
      description={t("addSeats.description")}
    >
      <div className="space-y-5">
        {error && <Alert>{error}</Alert>}

        <StepperField
          label={t("addSeats.seats")}
          value={seats}
          onChange={changeSeats}
          min={1}
          hint={t("addSeats.seatsHint", {
            purchased: subscription.purchasedSeats,
            total: subscription.purchasedSeats + seats,
          })}
        />
        <VolumeHint seats={subscription.purchasedSeats + seats} />

        <SummaryRows
          rows={[
            ...(estimate
              ? [
                  {
                    label: t("addSeats.dueNow"),
                    value: formatMoney(estimate.amount, price.currency),
                    strong: true,
                  },
                ]
              : []),
            ...(end
              ? [
                  {
                    label: t("addSeats.fromRenewal", { date: formatDay(end) }),
                    value: `${formatMoney(
                      seatsTotal(price, subscription.purchasedSeats + seats),
                      price.currency,
                    )} ${t("perMonth")}`,
                  },
                ]
              : []),
          ]}
        />
        {estimate && (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {t("addSeats.prorated", {
              seats,
              price: formatMoney(price.seatPrice, price.currency),
              days: estimate.daysRemaining,
              cycle: estimate.daysInCycle,
            })}
          </p>
        )}
        <CreditNote />

        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            {tc("cancel")}
          </Button>
          <Button onClick={submit} loading={pending}>
            {pending ? tc("saving") : t("addSeats.submit")}
            {!pending && <ArrowRightIcon aria-hidden="true" className="size-4" />}
          </Button>
        </DialogActions>
      </div>
    </Dialog>
  );
}

/**
 * PATCH /v1/billing/subscription. Fewer seats from the next renewal: what is paid stays usable
 * until then, and the renewal bills the larger of this and the seats in use.
 */
export function ScheduleSeatsDialog({
  subscription,
  price,
  onClose,
}: {
  subscription: Subscription;
  price: SeatPrice | undefined;
  onClose: () => void;
}) {
  const t = useTranslations("billing");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const queryClient = useQueryClient();
  const { purchasedSeats, occupiedSeats, scheduledSeats } = subscription;
  const [seats, setSeats] = useState(scheduledSeats ?? purchasedSeats);
  const [pending, setPending] = useState<"save" | "clear" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const billed = Math.max(seats, occupiedSeats);
  const renewal = subscription.currentPeriodEnd ? formatDay(subscription.currentPeriodEnd) : null;
  // Back to the full count is the same as no schedule.
  const next = seats >= purchasedSeats ? null : seats;
  const changed = next !== scheduledSeats;

  async function save(value: number | null, kind: "save" | "clear") {
    setPending(kind);
    setError(null);
    const result = await scheduleSeats(value);
    setPending(null);
    if (!result.ok) {
      setError(errorMessage(result));
      return;
    }
    await queryClient.invalidateQueries({ queryKey: SUBSCRIPTION_KEY });
    toast.success(
      value === null
        ? t("reduce.cleared")
        : t("reduce.saved", { seats: value, date: renewal ?? "" }),
    );
    onClose();
  }

  return (
    <Dialog
      open
      onClose={pending ? () => {} : onClose}
      icon={MinusCircleIcon}
      title={t("reduce.title")}
      description={t("reduce.description", { date: renewal ?? "" })}
    >
      <div className="space-y-5">
        {error && <Alert>{error}</Alert>}

        <StepperField
          label={t("reduce.seats")}
          value={seats}
          onChange={setSeats}
          min={1}
          max={purchasedSeats}
          hint={t("reduce.seatsHint", { purchased: purchasedSeats, occupied: occupiedSeats })}
        />

        {seats < occupiedSeats && (
          <Alert tone="info">{t("reduce.belowOccupied", { occupied: occupiedSeats })}</Alert>
        )}

        {price && (
          <SummaryRows
            rows={[
              {
                label: t("reduce.renewal", { date: renewal ?? "" }),
                value: `${formatMoney(seatsTotal(price, billed), price.currency)} ${t("perMonth")}`,
                strong: true,
              },
            ]}
          />
        )}

        <DialogActions>
          {scheduledSeats !== null && (
            <Button
              variant="ghost"
              onClick={() => save(null, "clear")}
              loading={pending === "clear"}
              disabled={pending !== null}
            >
              {t("reduce.clear")}
            </Button>
          )}
          <Button variant="secondary" onClick={onClose} disabled={pending !== null}>
            {tc("cancel")}
          </Button>
          <Button
            onClick={() => save(next, "save")}
            loading={pending === "save"}
            disabled={!changed || pending !== null}
          >
            {pending === "save" ? tc("saving") : tc("save")}
          </Button>
        </DialogActions>
      </div>
    </Dialog>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Credit                                                                                      */
/* ------------------------------------------------------------------------------------------ */

/**
 * POST /v1/billing/credit/top-ups: any amount, paid on Xendit's page. Suggests a few months of
 * the current seats. Mount only while open.
 */
export function TopUpDialog({
  price,
  seats,
  onClose,
}: {
  price: SeatPrice | undefined;
  /** Seats to suggest amounts for (the purchased seats). */
  seats: number;
  onClose: () => void;
}) {
  const t = useTranslations("billing.credit");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const formatMoney = useFormatMoney();
  const currency = price?.currency ?? "IDR";
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState(false);
  const schema = useMemo(() => createTopUpSchema(tv), [tv]);
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { amount: "" } });
  const amount = useWatch({ control, name: "amount" });
  const busy = isSubmitting || redirecting;
  const suggestions = price
    ? [1, 3, 6].map((months) => ({ months, amount: seatsTotal(price, seats * months) }))
    : [];

  // Back from the payment page via the browser's Back button: the page comes from the cache.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => event.persisted && setRedirecting(false);
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  async function onSubmit(values: TopUpValues) {
    setFormError(null);
    const result = await topUpCredit(
      { amount: new Decimal(values.amount).toString(), currency },
      idempotencyKey,
    );
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setFormError(errorMessage(result));
      return;
    }
    if (!isSafePaymentUrl(result.data.paymentUrl)) {
      setFormError(t("badUrl"));
      return;
    }
    setRedirecting(true);
    window.location.assign(result.data.paymentUrl);
  }

  return (
    <Dialog
      open
      onClose={busy ? () => {} : onClose}
      icon={BanknotesIcon}
      title={t("topUpTitle")}
      description={t("topUpDescription")}
    >
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {formError && <Alert>{formError}</Alert>}
        <TextField
          label={t("amount", { currency })}
          inputMode="numeric"
          placeholder="0"
          align="right"
          error={errors.amount?.message}
          {...register("amount", {
            onChange: () => setIdempotencyKey(newIdempotencyKey()),
          })}
        />
        {suggestions.length > 0 && seats > 0 && (
          <div className="flex flex-wrap gap-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion.months}
                type="button"
                onClick={() => {
                  setValue("amount", suggestion.amount, { shouldValidate: true });
                  setIdempotencyKey(newIdempotencyKey());
                }}
                className={clsx(
                  "rounded-full px-3 py-1 text-xs font-medium ring-1 transition-colors ring-inset",
                  amount === suggestion.amount
                    ? "bg-brand-50 text-brand-800 ring-brand-300 dark:bg-brand-500/10 dark:text-brand-200 dark:ring-brand-500/40"
                    : "bg-white text-zinc-700 ring-zinc-200 hover:bg-zinc-50 dark:bg-white/5 dark:text-zinc-300 dark:ring-white/10 dark:hover:bg-white/10",
                )}
              >
                {t("suggestion", {
                  months: suggestion.months,
                  amount: formatMoney(suggestion.amount, currency),
                })}
              </button>
            ))}
          </div>
        )}
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("topUpNote")}</p>
        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {tc("cancel")}
          </Button>
          <Button type="submit" loading={busy}>
            {busy ? t("redirecting") : t("topUpSubmit")}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
