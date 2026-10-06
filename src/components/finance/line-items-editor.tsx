"use client";

import { PlusIcon, TrashIcon } from "@heroicons/react/20/solid";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { ComboboxField } from "@/components/ui/combobox-field";
import { Card } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import type { components } from "@/lib/api/schema";
import {
  accountOptions,
  type DocKind,
  dec,
  previewTotals,
  taxLabel,
  useAccounts,
  useTaxRates,
} from "@/lib/finance";
import { useFormatMoney } from "@/lib/format";
import { blankInvoiceLine, type InvoiceValues } from "@/lib/validations/finance";
import { ItemField } from "./item-field";

type Item = components["schemas"]["Item"];

/** The fields this editor reads and writes; any form with these can host it. */
export type LinesFormValues = { currency: string; lines: InvoiceValues["lines"] };

/**
 * Line items card with live totals, shared by invoices, bills, quotations and orders.
 * Must be rendered inside a react-hook-form `FormProvider`.
 */
export function LineItemsEditor({ kind }: { kind: DocKind }) {
  const t = useTranslations("documents");
  const tc = useTranslations("common");
  const formatMoney = useFormatMoney();
  const {
    register,
    control,
    setValue,
    getValues,
    formState: { errors },
  } = useFormContext<LinesFormValues>();
  const { fields, append, remove } = useFieldArray({ control, name: "lines" });
  const lines = useWatch({ control, name: "lines" });
  const currency = useWatch({ control, name: "currency" });
  const { accounts } = useAccounts();
  const { taxRates, byId: taxById } = useTaxRates();

  const totals = useMemo(() => previewTotals(lines ?? [], taxById), [lines, taxById]);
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
  const lineAccountType = kind === "ar" ? "revenue" : "expense";
  const accountChoices = useMemo(
    () => [{ value: "", label: defaultLabel }, ...accountOptions(accounts, { types: [lineAccountType] })],
    [accounts, lineAccountType, defaultLabel],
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

  return (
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
  );
}
