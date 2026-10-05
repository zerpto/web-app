"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { PlusIcon, TrashIcon } from "@heroicons/react/20/solid";
import { useQueryClient } from "@tanstack/react-query";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { Button, buttonStyles } from "@/components/ui/button";
import { ComboboxField } from "@/components/ui/combobox-field";
import { Card, PageHeader, QueryError } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import {
  createApInvoice,
  createArInvoice,
  updateApInvoice,
  updateArInvoice,
} from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import type { components } from "@/lib/api/schema";
import { useAllRows } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import {
  accountOptions,
  DOCS,
  type DocKind,
  dec,
  previewTotals,
  taxLabel,
  useAccounts,
  useBaseCurrency,
  useTaxRates,
} from "@/lib/finance";
import { today, useFormatMoney } from "@/lib/format";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import {
  apInvoiceBody,
  arInvoiceBody,
  blankInvoiceLine,
  createInvoiceSchema,
  invoiceToValues,
  type InvoiceValues,
} from "@/lib/validations/finance";
import { ItemField } from "./item-field";
import { useInvoice } from "./lookups";
import { PartyField } from "./party-field";

type Item = components["schemas"]["Item"];

/** Create (no id) or edit (draft id) a sales invoice / purchase bill. */
export function InvoiceForm({
  kind,
  invoiceId,
  presetParty = "",
}: {
  kind: DocKind;
  invoiceId?: string;
  presetParty?: string;
}) {
  const t = useTranslations("documents");
  const baseCurrency = useBaseCurrency();
  const doc = DOCS[kind];
  const existing = useInvoice(kind, invoiceId);

  if (invoiceId) {
    if (existing.isPending) {
      return <div aria-busy="true" className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5" />;
    }
    if (existing.isError) {
      return (
        <div className="space-y-6">
          <BackLink href={doc.invoicesHref}>{t(`backTo.${kind}`)}</BackLink>
          <Card>
            <QueryError error={existing.error} onRetry={() => existing.refetch()} />
          </Card>
        </div>
      );
    }
    if (existing.data.status !== "draft") {
      return (
        <div className="space-y-6">
          <BackLink href={doc.invoicesHref}>{t(`backTo.${kind}`)}</BackLink>
          <Alert tone="info">{t("onlyDrafts")}</Alert>
          <Link href={`${doc.invoicesHref}/${invoiceId}`} className={buttonStyles("secondary")}>
            {t("openDocument")} {existing.data.number}
          </Link>
        </div>
      );
    }
  }

  const initial: InvoiceValues = existing.data
    ? invoiceToValues(existing.data)
    : {
        partyId: presetParty,
        vendorInvoiceNumber: "",
        invoiceDate: today(),
        dueDate: "",
        currency: baseCurrency,
        notes: "",
        lines: [{ ...blankInvoiceLine }],
      };

  return <InvoiceFormBody kind={kind} invoiceId={invoiceId} number={existing.data?.number} initial={initial} />;
}

function InvoiceFormBody({
  kind,
  invoiceId,
  number,
  initial,
}: {
  kind: DocKind;
  invoiceId?: string;
  number?: string;
  initial: InvoiceValues;
}) {
  const t = useTranslations("documents");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const formatMoney = useFormatMoney();
  const queryClient = useQueryClient();
  const router = useRouter();
  const doc = DOCS[kind];
  const { accounts } = useAccounts();
  const { taxRates, byId: taxById } = useTaxRates();
  const currencies = useAllRows("/v1/currencies");
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createInvoiceSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<InvoiceValues>({ resolver: zodResolver(schema), defaultValues: initial });
  const { fields, append, remove } = useFieldArray({ control, name: "lines" });
  const lines = useWatch({ control, name: "lines" });
  const currency = useWatch({ control, name: "currency" });

  const totals = useMemo(() => previewTotals(lines ?? [], taxById), [lines, taxById]);
  const currencyOptions = useMemo(
    () =>
      currencies.rows.length > 0
        ? currencies.rows.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))
        : [{ value: initial.currency, label: initial.currency }],
    [currencies.rows, initial.currency],
  );
  const noTax = t("noTax");
  const taxOptions = useMemo(
    () => [
      { value: "", label: noTax },
      ...taxRates
        .filter((rate) => rate.status === "active")
        .map((rate) => ({ value: rate.id, label: taxLabel(rate) })),
    ],
    [taxRates, noTax],
  );
  const defaultLabel = t("accountDefault");
  const accountChoices = useMemo(
    () => [
      { value: "", label: defaultLabel },
      ...accountOptions(accounts, { types: [doc.lineAccountType] }),
    ],
    [accounts, doc.lineAccountType, defaultLabel],
  );

  function fillFromItem(index: number, item: Item | null) {
    if (!item) return;
    setValue(`lines.${index}.description`, item.name, { shouldValidate: true });
    const price = kind === "ar" ? item.sales_price : item.purchase_price;
    if (price && price.currency === getValues("currency")) {
      setValue(`lines.${index}.unitPrice`, price.amount, { shouldValidate: true });
    }
    setValue(`lines.${index}.taxRateId`, item.tax_rate_id ?? "");
    setValue(`lines.${index}.accountId`, (kind === "ar" ? item.sales_account_id : item.purchase_account_id) ?? "");
  }

  async function onSubmit(values: InvoiceValues) {
    setFormError(null);
    let result;
    if (kind === "ar") {
      const body = arInvoiceBody(values);
      result = invoiceId ? await updateArInvoice(invoiceId, body) : await createArInvoice(body, idempotencyKey);
    } else {
      const body = apInvoiceBody(values);
      result = invoiceId ? await updateApInvoice(invoiceId, body) : await createApInvoice(body, idempotencyKey);
    }
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          customer_id: "partyId",
          vendor_id: "partyId",
          vendor_invoice_number: "vendorInvoiceNumber",
          invoice_date: "invoiceDate",
          due_date: "dueDate",
          currency: "currency",
        }),
      );
      return;
    }
    await invalidateResource(queryClient, doc.invoicesPath);
    toast.success(t(invoiceId ? "draftUpdated" : "draftCreated", { number: result.data.number }));
    router.push(`${doc.invoicesHref}/${encodeURIComponent(result.data.id)}`);
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <BackLink href={invoiceId ? `${doc.invoicesHref}/${invoiceId}` : doc.invoicesHref}>
        {invoiceId && number ? number : t(`backTo.${kind}`)}
      </BackLink>
      <PageHeader
        title={invoiceId && number ? t(`editTitle.${kind}`, { number }) : t(`newTitle.${kind}`)}
        description={t(`newDescription.${kind}`)}
      />
      {formError && <Alert>{formError}</Alert>}

      <Card className="grid gap-5 p-6 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <Controller
            name="partyId"
            control={control}
            render={({ field }) => (
              <PartyField
                kind={kind}
                label={t(`party.${kind}`)}
                value={field.value}
                onChange={field.onChange}
                error={errors.partyId?.message}
              />
            )}
          />
        </div>
        {kind === "ap" && (
          <div className="sm:col-span-2">
            <TextField
              label={t("vendorInvoiceNumber")}
              hint={t("vendorInvoiceNumberHint")}
              error={errors.vendorInvoiceNumber?.message}
              {...register("vendorInvoiceNumber")}
            />
          </div>
        )}
        <TextField label={t("invoiceDate")} type="date" error={errors.invoiceDate?.message} {...register("invoiceDate")} />
        <TextField
          label={t("dueDateLabel")}
          type="date"
          hint={t("dueDateHint")}
          error={errors.dueDate?.message}
          {...register("dueDate")}
        />
        <Controller
          name="currency"
          control={control}
          render={({ field }) => (
            <SelectField
              label={t("currency")}
              value={field.value}
              onChange={field.onChange}
              options={currencyOptions}
              error={errors.currency?.message}
            />
          )}
        />
      </Card>

      <Card className="p-6">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("lines")}</h2>
        <div className="mt-4 space-y-4">
          {fields.map((field, index) => {
            const line = lines?.[index];
            const lineTotal = line ? dec(line.quantity).times(dec(line.unitPrice)) : new Decimal(0);
            const lineErrors = errors.lines?.[index];
            return (
              <div
                key={field.id}
                className="grid grid-cols-2 gap-3 rounded-xl bg-zinc-50 p-4 ring-1 ring-zinc-200 ring-inset md:grid-cols-12 dark:bg-white/[0.03] dark:ring-white/10"
              >
                <div className="col-span-2 md:col-span-4">
                  <Controller
                    name={`lines.${index}.itemId`}
                    control={control}
                    render={({ field: f }) => (
                      <ItemField
                        label={t("item")}
                        value={f.value}
                        onChange={f.onChange}
                        onSelect={(item) => fillFromItem(index, item)}
                      />
                    )}
                  />
                </div>
                <div className="col-span-2 md:col-span-4">
                  <TextField
                    compact
                    label={t("lineDescription")}
                    placeholder={t("lineDescription")}
                    error={lineErrors?.description?.message}
                    {...register(`lines.${index}.description`)}
                  />
                </div>
                <div className="md:col-span-1">
                  <TextField
                    compact
                    align="right"
                    label={t("quantity")}
                    placeholder={t("quantity")}
                    inputMode="decimal"
                    error={lineErrors?.quantity?.message}
                    {...register(`lines.${index}.quantity`)}
                  />
                </div>
                <div className="md:col-span-3">
                  <TextField
                    compact
                    align="right"
                    label={t("unitPrice")}
                    placeholder={t("unitPrice")}
                    inputMode="decimal"
                    error={lineErrors?.unitPrice?.message}
                    {...register(`lines.${index}.unitPrice`)}
                  />
                </div>
                <div className="col-span-1 md:col-span-3">
                  <Controller
                    name={`lines.${index}.taxRateId`}
                    control={control}
                    render={({ field: f }) => (
                      <SelectField label={t("tax")} value={f.value} onChange={f.onChange} options={taxOptions} />
                    )}
                  />
                </div>
                <div className="col-span-1 md:col-span-5">
                  <Controller
                    name={`lines.${index}.accountId`}
                    control={control}
                    render={({ field: f }) => (
                      <ComboboxField
                        label={t(`lineAccount.${kind}`)}
                        value={f.value}
                        onChange={f.onChange}
                        options={accountChoices}
                        emptyText={tc("noResults")}
                      />
                    )}
                  />
                </div>
                <div className="col-span-2 flex items-end justify-between gap-3 md:col-span-4">
                  <div>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("lineTotal")}</p>
                    <p className="text-sm font-semibold text-zinc-900 tabular-nums dark:text-white">
                      {formatMoney(lineTotal.toDecimalPlaces(2), currency)}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={t("removeLine")}
                    disabled={fields.length <= 1}
                    onClick={() => remove(index)}
                    className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-white/10 dark:hover:text-zinc-200"
                  >
                    <TrashIcon aria-hidden="true" className="size-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-4">
          <Button variant="ghost" size="sm" onClick={() => append({ ...blankInvoiceLine })}>
            <PlusIcon aria-hidden="true" className="size-4" />
            {t("addLine")}
          </Button>
        </div>
        {typeof errors.lines?.message === "string" && (
          <p role="alert" className="mt-3 text-sm text-danger-700 dark:text-danger-400">{errors.lines.message}</p>
        )}

        <div className="mt-6 flex justify-end border-t border-zinc-200 pt-5 dark:border-white/10">
          <dl className="w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <dt>{t("subtotal")}</dt>
              <dd className="tabular-nums">{formatMoney(totals.subtotal, currency)}</dd>
            </div>
            <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
              <dt>{t("taxTotal")}</dt>
              <dd className="tabular-nums">{formatMoney(totals.tax, currency)}</dd>
            </div>
            <div className="flex justify-between border-t border-zinc-200 pt-3 text-base font-semibold text-zinc-900 dark:border-white/10 dark:text-white">
              <dt>{t("total")}</dt>
              <dd className="tabular-nums">{formatMoney(totals.total, currency)}</dd>
            </div>
            <p className="pt-1 text-xs text-zinc-500 dark:text-zinc-400">{t("estimateNote")}</p>
          </dl>
        </div>
      </Card>

      <Card className="p-6">
        <TextAreaField label={t("notes")} placeholder={t("notesPlaceholder")} {...register("notes")} />
      </Card>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("draftNote")}</p>
        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <Button
            variant="secondary"
            onClick={() => router.push(invoiceId ? `${doc.invoicesHref}/${invoiceId}` : doc.invoicesHref)}
            disabled={isSubmitting}
          >
            {tc("cancel")}
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isSubmitting ? t("saving") : t("saveDraft")}
          </Button>
        </div>
      </div>
    </form>
  );
}
