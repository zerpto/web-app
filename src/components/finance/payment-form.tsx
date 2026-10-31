"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@headlessui/react";
import { CheckIcon } from "@heroicons/react/16/solid";
import { ComboboxField } from "@/components/ui/combobox-field";
import { PageHeader, QueryError } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { createApPayment, createArPayment, updateApPayment } from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useAllRows } from "@/lib/api/use-cursor-list";
import { cashAccountLabel, useCashAccounts } from "@/lib/cash";
import { useCurrencies } from "@/lib/currencies";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import {
  type AnyInvoice,
  DOCS,
  type DocKind,
  dec,
  isOverdue,
  partyIdOf,
  toApiDecimal,
  useBaseCurrency,
} from "@/lib/finance";
import { dayKey, today, useFormatDay, useFormatMoney, toDate } from "@/lib/format";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import {
  createPaymentSchema,
  PAYMENT_METHODS,
  type PaymentValues,
} from "@/lib/validations/finance";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useInvoice } from "./lookups";
import { PartyField } from "./party-field";
import { DetailSection } from "@/components/ui/detail";

/** Record a customer/vendor payment and apply it to open documents. `?invoice=` prefills it. */
export function PaymentForm({
  kind,
  paymentId,
  presetInvoice,
  presetParty = "",
  lockParty,
  backHref,
  savedHref,
}: {
  kind: DocKind;
  /** Edit this draft vendor payment instead of recording a new one. */
  paymentId?: string;
  presetInvoice?: string;
  presetParty?: string;
  /** Shows the party read-only (the party-scoped route). */
  lockParty?: boolean;
  /** Where Cancel goes (default: the payments list). */
  backHref?: string;
  /** Where to go after recording (default: the payment under the global list). */
  savedHref?: (id: string) => string;
}) {
  const preset = useInvoice(kind, presetInvoice);
  const baseCurrency = useBaseCurrency();
  const existing = useApiQuery(
    "/v1/ap/payments/{id}",
    { id: paymentId ?? "" },
    (request) => sdk.apPayments.getApPayment(request),
    { enabled: Boolean(paymentId) },
  );

  if (paymentId && existing.isPending) {
    return (
      <div
        aria-busy="true"
        className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (paymentId && existing.isError) {
    return (
      <div className="space-y-6">
        <DetailSection>
          <QueryError error={existing.error} onRetry={() => existing.refetch()} />
        </DetailSection>
      </div>
    );
  }
  if (paymentId && existing.data) {
    const payment = existing.data;
    return (
      <PaymentFormBody
        kind={kind}
        paymentId={paymentId}
        initialParty={payment.vendorId}
        initialCurrency={payment.currency}
        initialAllocations={Object.fromEntries(
          payment.allocations.map((a) => [a.invoiceId, a.amount]),
        )}
        initialValues={{
          paymentDate: dayKey(payment.paymentDate),
          method: payment.method ?? "bank_transfer",
          reference: payment.reference ?? "",
          cashAccountId: payment.paidVia.cashAccountId ?? "",
        }}
        initialAmount={payment.amount}
        initialPurchaseOrderId={payment.purchaseOrderId ?? ""}
        lockParty
        backHref={backHref}
        savedHref={savedHref}
      />
    );
  }

  if (presetInvoice && preset.isPending) {
    return (
      <div
        aria-busy="true"
        className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (presetInvoice && preset.isError) {
    return (
      <div className="space-y-6">
        <DetailSection>
          <QueryError error={preset.error} onRetry={() => preset.refetch()} />
        </DetailSection>
      </div>
    );
  }
  const invoice = preset.data;
  return (
    <PaymentFormBody
      kind={kind}
      initialParty={invoice ? partyIdOf(invoice) : presetParty}
      initialCurrency={invoice?.currency ?? baseCurrency}
      initialAllocations={invoice ? { [invoice.id]: invoice.amountDue } : {}}
      lockParty={lockParty}
      backHref={backHref}
      savedHref={savedHref}
    />
  );
}

function PaymentFormBody({
  kind,
  paymentId,
  initialParty,
  initialCurrency,
  initialAllocations,
  initialValues,
  initialAmount,
  initialPurchaseOrderId = "",
  lockParty,
  backHref,
  savedHref,
}: {
  kind: DocKind;
  paymentId?: string;
  initialParty: string;
  initialCurrency: string;
  initialAllocations: Record<string, string>;
  initialValues?: Partial<PaymentValues>;
  initialAmount?: string;
  initialPurchaseOrderId?: string;
  lockParty?: boolean;
  backHref?: string;
  savedHref?: (id: string) => string;
}) {
  const t = useTranslations("payments");
  const td = useTranslations("documents");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const formatMoney = useFormatMoney();
  const formatDay = useFormatDay();
  const queryClient = useQueryClient();
  const router = useRouter();
  const doc = DOCS[kind];
  const { accounts: cashAccounts } = useCashAccounts();
  const currencies = useCurrencies();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const [allocations, setAllocations] = useState<Record<string, string>>(initialAllocations);
  const [amountOverride, setAmountOverride] = useState<string | null>(initialAmount ?? null);
  const [rowErrors, setRowErrors] = useState<Record<string, boolean>>({});
  const [pending, setPending] = useState(false);
  const [purchaseOrderId, setPurchaseOrderId] = useState(initialPurchaseOrderId);
  const schema = useMemo(() => createPaymentSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<PaymentValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      partyId: initialParty,
      paymentDate: today(),
      currency: initialCurrency,
      method: "bank_transfer",
      reference: "",
      cashAccountId: "",
      ...initialValues,
    },
  });
  const partyId = useWatch({ control, name: "partyId" });
  const currency = useWatch({ control, name: "currency" });

  const invoices = useAllRows(doc.invoicesPath, {
    filters: { [kind === "ar" ? "customerId" : "vendorId"]: partyId } as never,
    enabled: Boolean(partyId),
  });
  const open = useMemo(
    () =>
      (invoices.rows as AnyInvoice[])
        .filter(
          (invoice) =>
            (invoice.status === "posted" || invoice.status === "partially_paid") &&
            invoice.currency === currency &&
            dec(invoice.amountDue).gt(0),
        )
        .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime()),
    [invoices.rows, currency],
  );

  // A vendor payment with no bills is a down payment, optionally for one purchase order.
  const orders = useAllRows("/v1/purchasing/orders", {
    filters: { vendorId: partyId } as never,
    enabled: kind === "ap" && Boolean(partyId),
  });
  const orderOptions = useMemo(
    () =>
      orders.rows
        .filter((order) => order.status !== "cancelled" && order.status !== "closed")
        .map((order) => ({
          value: order.id,
          label: order.number,
          description: formatMoney(order.total, order.currency),
        })),
    [orders.rows, formatMoney],
  );

  const totalApplied = useMemo(
    () => Object.values(allocations).reduce((sum, value) => sum.plus(dec(value)), new Decimal(0)),
    [allocations],
  );
  const amountText = amountOverride ?? (totalApplied.isZero() ? "" : totalApplied.toFixed(2));
  const amount = dec(amountText);
  const unapplied = amount.minus(totalApplied);

  const cashAccountOptions = useMemo(
    () =>
      cashAccounts
        .filter((account) => account.status === "active")
        .map((account) => ({ value: account.id, label: cashAccountLabel(account) })),
    [cashAccounts],
  );
  const currencyOptions = useMemo(
    () =>
      currencies.rows.length > 0
        ? currencies.rows.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))
        : [{ value: initialCurrency, label: initialCurrency }],
    [currencies.rows, initialCurrency],
  );

  function toggle(invoice: AnyInvoice) {
    setAllocations((current) => {
      const next = { ...current };
      if (invoice.id in next) delete next[invoice.id];
      else next[invoice.id] = invoice.amountDue;
      return next;
    });
    setAmountOverride(null);
  }

  async function onSubmit(values: PaymentValues) {
    setFormError(null);
    const applied = open.flatMap((invoice) => {
      const raw = allocations[invoice.id];
      return raw !== undefined && dec(raw).gt(0) ? [{ invoice, value: dec(raw) }] : [];
    });
    const tooMuch = Object.fromEntries(
      applied
        .filter(({ invoice, value }) => value.gt(dec(invoice.amountDue)))
        .map(({ invoice }) => [invoice.id, true]),
    );
    setRowErrors(tooMuch);
    if (Object.keys(tooMuch).length > 0) {
      setFormError(t("applyBody"));
      return;
    }
    // Customers pay invoices; a vendor payment may also stand alone as a down payment.
    if (applied.length === 0 && kind === "ar") {
      setFormError(tv("allocationsRequired"));
      return;
    }
    if (!amount.gt(0)) {
      setFormError(tv("amountRequired"));
      return;
    }
    if (totalApplied.gt(amount)) {
      setFormError(t("overApplied"));
      return;
    }

    setPending(true);
    const common = {
      paymentDate: toDate(values.paymentDate),
      currency: values.currency,
      amount: toApiDecimal(amount),
      method: values.method,
      reference: values.reference || null,
      allocations: applied.map(({ invoice, value }) => ({
        invoiceId: invoice.id,
        amount: toApiDecimal(value),
      })),
    };
    const apBody = {
      ...common,
      paidVia: { cashAccountId: values.cashAccountId },
      ...(applied.length === 0 && purchaseOrderId && { purchaseOrderId }),
    };
    const result = paymentId
      ? await updateApPayment(paymentId, { vendorId: values.partyId, ...apBody })
      : kind === "ar"
        ? await createArPayment(
            { customerId: values.partyId, ...common, cashAccountId: values.cashAccountId },
            idempotencyKey,
          )
        : await createApPayment({ vendorId: values.partyId, ...apBody }, idempotencyKey);
    setPending(false);

    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          customer_id: "partyId",
          vendor_id: "partyId",
          payment_date: "paymentDate",
          cash_account_id: "cashAccountId",
        }),
      );
      return;
    }
    await invalidateResource(
      queryClient,
      doc.invoicesPath,
      doc.paymentsPath,
      "/v1/gl/journal-entries",
      "/v1/reports",
    );
    toast.success(t(paymentId ? "updated" : "recorded"));
    const savedId = result.data.id;
    router.push(savedHref?.(savedId) ?? `${doc.paymentsHref}/${encodeURIComponent(savedId)}`);
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      <PageHeader
        title={paymentId ? t("editTitle") : t(`newTitle.${kind}`)}
        description={t(`newDescription.${kind}`)}
      />
      {formError && <Alert>{formError}</Alert>}

      <DetailSection className="grid gap-3 py-3 pr-(--gutter) pl-(--row-start) sm:grid-cols-2 lg:grid-cols-3">
        <div className="sm:col-span-2 lg:col-span-1">
          <Controller
            name="partyId"
            control={control}
            render={({ field }) => (
              <PartyField
                kind={kind}
                label={t(`party.${kind}`)}
                value={field.value}
                onChange={(id) => {
                  field.onChange(id);
                  setAllocations({});
                  setPurchaseOrderId("");
                  setAmountOverride(null);
                }}
                error={errors.partyId?.message}
                disabled={lockParty}
              />
            )}
          />
        </div>
        <TextField
          label={t("paymentDate")}
          type="date"
          error={errors.paymentDate?.message}
          {...register("paymentDate")}
        />
        <Controller
          name="currency"
          control={control}
          render={({ field }) => (
            <SelectField
              label={t("currency")}
              value={field.value}
              onChange={(code) => {
                field.onChange(code);
                setAllocations({});
                setAmountOverride(null);
              }}
              options={currencyOptions}
            />
          )}
        />
        <Controller
          name="method"
          control={control}
          render={({ field }) => (
            <SelectField
              label={t("method")}
              value={field.value}
              onChange={field.onChange}
              options={PAYMENT_METHODS.map((value) => ({ value, label: t(`methods.${value}`) }))}
            />
          )}
        />
        <Controller
          name="cashAccountId"
          control={control}
          render={({ field }) => (
            <ComboboxField
              label={t(`depositAccount.${kind}`)}
              hint={t("depositHint")}
              value={field.value}
              onChange={field.onChange}
              options={cashAccountOptions}
              emptyText={tc("noResults")}
              error={errors.cashAccountId?.message}
            />
          )}
        />
        <TextField
          label={t("referenceLabel")}
          placeholder={t("referencePlaceholder")}
          {...register("reference")}
        />
        <div className="sm:col-span-2 lg:col-span-1">
          <TextField
            label={t(`amountLabel.${kind}`)}
            hint={t("amountHint")}
            inputMode="decimal"
            align="right"
            value={amountText}
            onChange={(event) => setAmountOverride(event.target.value)}
          />
        </div>
      </DetailSection>

      <DetailSection>
        <div className="py-3 pr-(--gutter) pl-(--row-start)">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
            {t(`applyTitle.${kind}`)}
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{t("applyBody")}</p>
          {kind === "ap" && (
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{t("downPaymentNote")}</p>
          )}
        </div>
        {!partyId ? (
          <p className="border-t border-zinc-200 py-5 pr-(--gutter) pl-(--row-start) text-center text-sm text-zinc-500 dark:border-white/10 dark:text-zinc-400">
            {t(`pickParty.${kind}`)}
          </p>
        ) : invoices.isPending || !invoices.isComplete ? (
          <div
            className="h-24 animate-pulse border-t border-zinc-200 dark:border-white/10"
            aria-busy="true"
          />
        ) : invoices.isError ? (
          <QueryError error={invoices.error} onRetry={() => invoices.refetch()} />
        ) : open.length === 0 ? (
          <p className="border-t border-zinc-200 py-5 pr-(--gutter) pl-(--row-start) text-center text-sm text-zinc-500 dark:border-white/10 dark:text-zinc-400">
            {t(`noOpen.${kind}`, { currency })}
          </p>
        ) : (
          <ul className="divide-y divide-zinc-200 border-t border-zinc-200 dark:divide-white/10 dark:border-white/10">
            {open.map((invoice) => {
              const selected = invoice.id in allocations;
              return (
                <li
                  key={invoice.id}
                  className={clsx(
                    "flex flex-wrap items-center gap-x-4 gap-y-3 py-2.5 pr-(--gutter) pl-(--row-start)",
                    selected && "bg-brand-50/40 dark:bg-brand-500/5",
                  )}
                >
                  <Checkbox
                    checked={selected}
                    onChange={() => toggle(invoice)}
                    aria-label={invoice.number}
                    className="group data-checked:bg-brand-600 data-checked:ring-brand-600 data-focus:outline-brand-600 grid size-4.5 shrink-0 cursor-pointer place-items-center rounded-[5px] bg-white ring-1 ring-zinc-300 ring-inset data-focus:outline-2 data-focus:outline-offset-2 dark:bg-white/5 dark:ring-white/20"
                  >
                    <CheckIcon
                      aria-hidden="true"
                      className="size-3.5 text-white opacity-0 group-data-checked:opacity-100"
                    />
                  </Checkbox>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-zinc-900 dark:text-white">
                      {invoice.number}
                      {isOverdue(invoice, today()) && <Badge tone="warning">{td("overdue")}</Badge>}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {t("due")} {formatDay(invoice.dueDate)} · {t("owed")}{" "}
                      {formatMoney(invoice.amountDue, invoice.currency)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-36">
                      <TextField
                        compact
                        align="right"
                        label={`${invoice.number} · ${t("applyAmount")}`}
                        placeholder={t("applyAmount")}
                        inputMode="decimal"
                        disabled={!selected}
                        value={selected ? allocations[invoice.id] : ""}
                        error={rowErrors[invoice.id] ? t("owed") : undefined}
                        onChange={(event) => {
                          setAllocations((current) => ({
                            ...current,
                            [invoice.id]: event.target.value,
                          }));
                          setAmountOverride(null);
                        }}
                      />
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setAllocations((current) => ({
                          ...current,
                          [invoice.id]: invoice.amountDue,
                        }));
                        setAmountOverride(null);
                      }}
                    >
                      {t("payInFull")}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex flex-col gap-1 border-t border-zinc-200 bg-zinc-50/60 py-2.5 pr-(--gutter) pl-(--row-start) text-sm sm:flex-row sm:items-center sm:justify-between dark:border-white/10 dark:bg-white/[0.02]">
          <span className="font-semibold text-zinc-900 dark:text-white">
            {t("totalApplied")}:{" "}
            <span className="tabular-nums">{formatMoney(totalApplied, currency)}</span>
          </span>
          {unapplied.gt(0) && (
            <span className="text-zinc-600 dark:text-zinc-400">
              {t("unapplied", { amount: formatMoney(unapplied, currency) })} · {t("unappliedNote")}
            </span>
          )}
        </div>
      </DetailSection>

      {kind === "ap" && partyId && totalApplied.isZero() && (
        <DetailSection className="py-3 pr-(--gutter) pl-(--row-start)">
          <div className="grid items-end gap-3.5 sm:grid-cols-2">
            <ComboboxField
              label={t("purchaseOrder")}
              hint={t("purchaseOrderHint")}
              value={purchaseOrderId}
              onChange={setPurchaseOrderId}
              options={orderOptions}
              loading={orders.isPending}
              emptyText={t("noPurchaseOrders")}
            />
            {purchaseOrderId && (
              <div>
                <Button variant="ghost" size="sm" onClick={() => setPurchaseOrderId("")}>
                  {t("clear")}
                </Button>
              </div>
            )}
          </div>
        </DetailSection>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button
          variant="secondary"
          onClick={() =>
            router.push(
              backHref ??
                (paymentId
                  ? `${doc.paymentsHref}/${encodeURIComponent(paymentId)}`
                  : doc.paymentsHref),
            )
          }
          disabled={pending}
        >
          {tc("cancel")}
        </Button>
        <Button type="submit" loading={pending}>
          {pending ? t("submitting") : paymentId ? tc("save") : t("submit")}
        </Button>
      </div>
    </form>
  );
}
