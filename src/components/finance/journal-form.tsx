"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckCircleIcon,
  ExclamationTriangleIcon,
  PlusIcon,
  TrashIcon,
} from "@heroicons/react/20/solid";
import { useQueryClient } from "@tanstack/react-query";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { ComboboxField } from "@/components/ui/combobox-field";
import { PageHeader } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { createJournalEntry } from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { accountOptions, dec, useAccounts, useBaseCurrency } from "@/lib/finance";
import { useCurrencies } from "@/lib/currencies";
import { today, useFormatMoney } from "@/lib/format";
import { newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { createJournalSchema, type JournalValues, journalToBody } from "@/lib/validations/finance";
import { DetailSection } from "@/components/ui/detail";

const blankLine = { accountId: "", description: "", debit: "", credit: "" };

/** POST /v1/gl/journal-entries: a manual entry with live balance checking. */
export function JournalForm() {
  const t = useTranslations("journal");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const formatMoney = useFormatMoney();
  const queryClient = useQueryClient();
  const router = useRouter();
  const baseCurrency = useBaseCurrency();
  const { accounts } = useAccounts();
  const currencies = useCurrencies();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createJournalSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<JournalValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      date: today(),
      description: "",
      currency: baseCurrency,
      lines: [{ ...blankLine }, { ...blankLine }],
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "lines" });
  const lines = useWatch({ control, name: "lines" });
  const currency = useWatch({ control, name: "currency" });

  const totals = useMemo(() => {
    let debit = new Decimal(0);
    let credit = new Decimal(0);
    for (const line of lines ?? []) {
      debit = debit.plus(dec(line.debit));
      credit = credit.plus(dec(line.credit));
    }
    return { debit, credit, diff: debit.minus(credit) };
  }, [lines]);
  const balanced = totals.diff.isZero() && totals.debit.gt(0);

  const options = useMemo(() => accountOptions(accounts), [accounts]);
  const currencyOptions = useMemo(
    () =>
      currencies.rows.length > 0
        ? currencies.rows.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))
        : [{ value: baseCurrency, label: baseCurrency }],
    [currencies.rows, baseCurrency],
  );

  async function onSubmit(values: JournalValues) {
    setFormError(null);
    const result = await createJournalEntry(journalToBody(values), idempotencyKey);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setFormError(errorMessage(result));
      return;
    }
    await invalidateResource(queryClient, "/v1/gl/journal-entries", "/v1/reports");
    toast.success(t("posted", { number: result.data.number }));
    router.push(`/accounting/journal/${encodeURIComponent(result.data.id)}`);
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      <BackLink href="/accounting/journal">{t("title")}</BackLink>
      <PageHeader title={t("newTitle")} description={t("newDescription")} />
      {formError && <Alert>{formError}</Alert>}

      <DetailSection className="grid gap-3 py-3 pr-(--gutter) pl-(--row-start) sm:grid-cols-3">
        <TextField
          label={tc("date")}
          type="date"
          error={errors.date?.message}
          {...register("date")}
        />
        <div className="sm:col-span-2">
          <TextField
            label={t("descriptionLabel")}
            placeholder={t("descriptionPlaceholder")}
            autoFocus
            error={errors.description?.message}
            {...register("description")}
          />
        </div>
        <Controller
          name="currency"
          control={control}
          render={({ field }) => (
            <SelectField
              label={t("currency")}
              value={field.value}
              onChange={field.onChange}
              options={currencyOptions}
            />
          )}
        />
      </DetailSection>

      <DetailSection className="py-3 pr-(--gutter) pl-(--row-start)">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("lines")}</h2>
        <div className="mt-4 hidden grid-cols-12 gap-3 px-1 text-xs font-medium text-zinc-500 md:grid dark:text-zinc-400">
          <span className="col-span-4">{t("line")}</span>
          <span className="col-span-3">{t("lineDescription")}</span>
          <span className="col-span-2 text-right">{t("debit")}</span>
          <span className="col-span-2 text-right">{t("credit")}</span>
        </div>
        <div className="mt-2 space-y-4 md:space-y-2">
          {fields.map((field, index) => (
            <div
              key={field.id}
              className="grid grid-cols-2 gap-3 rounded-xl bg-zinc-50 p-3 md:grid-cols-12 md:items-start md:bg-transparent md:p-0 dark:bg-white/5 dark:md:bg-transparent"
            >
              <div className="col-span-2 md:col-span-4">
                <Controller
                  name={`lines.${index}.accountId`}
                  control={control}
                  render={({ field: f }) => (
                    <ComboboxField
                      compact
                      label={t("line")}
                      placeholder={t("line")}
                      value={f.value}
                      onChange={f.onChange}
                      options={options}
                      emptyText={tc("noResults")}
                      error={errors.lines?.[index]?.accountId?.message}
                    />
                  )}
                />
              </div>
              <div className="col-span-2 md:col-span-3">
                <TextField
                  compact
                  label={t("lineDescription")}
                  placeholder={t("lineDescription")}
                  {...register(`lines.${index}.description`)}
                />
              </div>
              <div className="md:col-span-2">
                <TextField
                  compact
                  align="right"
                  label={t("debit")}
                  placeholder={t("debit")}
                  inputMode="decimal"
                  error={errors.lines?.[index]?.debit?.message}
                  {...register(`lines.${index}.debit`, {
                    onChange: (e) => e.target.value && setValue(`lines.${index}.credit`, ""),
                  })}
                />
              </div>
              <div className="md:col-span-2">
                <TextField
                  compact
                  align="right"
                  label={t("credit")}
                  placeholder={t("credit")}
                  inputMode="decimal"
                  error={errors.lines?.[index]?.credit?.message}
                  {...register(`lines.${index}.credit`, {
                    onChange: (e) => e.target.value && setValue(`lines.${index}.debit`, ""),
                  })}
                />
              </div>
              <div className="col-span-2 flex justify-end md:col-span-1">
                <button
                  type="button"
                  aria-label={t("removeLine")}
                  disabled={fields.length <= 2}
                  onClick={() => remove(index)}
                  className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-white/10 dark:hover:text-zinc-200"
                >
                  <TrashIcon aria-hidden="true" className="size-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4">
          <Button variant="ghost" size="sm" onClick={() => append({ ...blankLine })}>
            <PlusIcon aria-hidden="true" className="size-4" />
            {t("addLine")}
          </Button>
        </div>
        {typeof errors.lines?.message === "string" && (
          <p role="alert" className="text-danger-700 dark:text-danger-400 mt-3 text-sm">
            {errors.lines.message}
          </p>
        )}
        {typeof errors.lines?.root?.message === "string" && (
          <p role="alert" className="text-danger-700 dark:text-danger-400 mt-3 text-sm">
            {errors.lines.root.message}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-4 border-t border-zinc-200 pt-5 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
          <p
            role="status"
            className={
              balanced
                ? "text-accent-700 dark:text-accent-400 flex items-center gap-2 text-sm font-medium"
                : "text-danger-700 dark:text-danger-400 flex items-center gap-2 text-sm font-medium"
            }
          >
            {balanced ? (
              <CheckCircleIcon aria-hidden="true" className="size-5" />
            ) : (
              <ExclamationTriangleIcon aria-hidden="true" className="size-5" />
            )}
            {balanced
              ? t("balanced")
              : t("difference", { amount: formatMoney(totals.diff.abs(), currency) })}
          </p>
          <dl className="flex gap-8 text-sm tabular-nums">
            <div className="text-right">
              <dt className="text-xs text-zinc-500 dark:text-zinc-400">{t("totalDebit")}</dt>
              <dd className="font-semibold text-zinc-900 dark:text-white">
                {formatMoney(totals.debit, currency)}
              </dd>
            </div>
            <div className="text-right">
              <dt className="text-xs text-zinc-500 dark:text-zinc-400">{t("totalCredit")}</dt>
              <dd className="font-semibold text-zinc-900 dark:text-white">
                {formatMoney(totals.credit, currency)}
              </dd>
            </div>
          </dl>
        </div>
      </DetailSection>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("postNote")}</p>
        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <Button
            variant="secondary"
            onClick={() => router.push("/accounting/journal")}
            disabled={isSubmitting}
          >
            {tc("cancel")}
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isSubmitting ? t("submitting") : t("submit")}
          </Button>
        </div>
      </div>
    </form>
  );
}
