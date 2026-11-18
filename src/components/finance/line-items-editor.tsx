"use client";

import type { Item } from "@zerpto/sdk";
import { PlusIcon, TrashIcon } from "@heroicons/react/20/solid";
import clsx from "clsx";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useEffect, useMemo } from "react";
import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { ComboboxField } from "@/components/ui/combobox-field";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import {
  accountOptions,
  type DocKind,
  dec,
  previewTotals,
  taxLabel,
  useAccounts,
  useTaxRates,
} from "@/lib/finance";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useFormatMoney } from "@/lib/format";
import { blankInvoiceLine, type InvoiceValues } from "@/lib/validations/finance";
import { ItemField } from "./item-field";
import { DetailSection } from "@/components/ui/detail";

/** The fields this editor reads and writes; any form with these can host it. */
export type LinesFormValues = { currency: string; lines: InvoiceValues["lines"] };

/**
 * Line items card with live totals, shared by invoices, bills, quotations and orders.
 * Must be rendered inside a react-hook-form `FormProvider`.
 */
export function LineItemsEditor({
  kind,
  error,
  lockStockedAccount = false,
  pricing = true,
}: {
  kind: DocKind;
  /**
   * False for a document that only asks for items and quantities (a request for quotation):
   * the price, tax, account and total columns and the totals block are left out.
   */
  pricing?: boolean;
  /** Lines of a stock-tracked item post to the inventory account, so their account can't be picked (expenses). */
  lockStockedAccount?: boolean;
  /** A server error about the lines as a whole; the API doesn't say which line, so the whole table is highlighted. */
  error?: boolean;
}) {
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
    () => [
      { value: "", label: defaultLabel },
      ...accountOptions(accounts, { types: [lineAccountType] }),
    ],
    [accounts, lineAccountType, defaultLabel],
  );

  function fillFromItem(index: number, item: Item | null) {
    if (!item) return;
    setValue(`lines.${index}.description`, item.name, { shouldValidate: true });
    if (!pricing) return;
    const price = kind === "ar" ? item.salesPrice : item.purchasePrice;
    if (price && price.currency === getValues("currency")) {
      setValue(`lines.${index}.unitPrice`, price.amount, { shouldValidate: true });
    }
    setValue(`lines.${index}.taxRateId`, item.taxRateId ?? "");
    setValue(
      `lines.${index}.accountId`,
      (kind === "ar" ? item.salesAccountId : item.purchaseAccountId) ?? "",
    );
  }

  return (
    <>
      <div
        className={clsx(
          "overflow-x-auto border-t border-zinc-200 dark:border-white/10",
          error && "ring-danger-500 dark:ring-danger-400 ring-1 ring-inset",
        )}
      >
        <table
          className={clsx(
            "w-full border-separate border-spacing-0 text-sm",
            pricing ? "min-w-[68rem]" : "min-w-[40rem]",
          )}
        >
          <thead className="bg-zinc-50 dark:bg-white/5">
            <tr>
              <th
                scope="col"
                className="w-64 border-b border-zinc-200 px-3 py-2 pl-(--row-start) text-left text-xs font-medium text-zinc-500 dark:border-white/10 dark:text-zinc-400"
              >
                {t("item")}
              </th>
              <th
                scope="col"
                className="w-56 border-b border-zinc-200 px-3 py-2 text-left text-xs font-medium text-zinc-500 dark:border-white/10 dark:text-zinc-400"
              >
                {t("lineDescription")}
              </th>
              <th
                scope="col"
                className="w-24 border-b border-zinc-200 px-3 py-2 text-right text-xs font-medium text-zinc-500 dark:border-white/10 dark:text-zinc-400"
              >
                {t("quantity")}
              </th>
              {pricing && (
                <>
                  <th
                    scope="col"
                    className="w-36 border-b border-zinc-200 px-3 py-2 text-right text-xs font-medium text-zinc-500 dark:border-white/10 dark:text-zinc-400"
                  >
                    {t("unitPrice")}
                  </th>
                  <th
                    scope="col"
                    className="w-44 border-b border-zinc-200 px-3 py-2 text-left text-xs font-medium text-zinc-500 dark:border-white/10 dark:text-zinc-400"
                  >
                    {t("tax")}
                  </th>
                  <th
                    scope="col"
                    className="w-56 border-b border-zinc-200 px-3 py-2 text-left text-xs font-medium text-zinc-500 dark:border-white/10 dark:text-zinc-400"
                  >
                    {t(`lineAccount.${kind}`)}
                  </th>
                  <th
                    scope="col"
                    className="w-36 border-b border-zinc-200 px-3 py-2 text-right text-xs font-medium text-zinc-500 dark:border-white/10 dark:text-zinc-400"
                  >
                    {t("lineTotal")}
                  </th>
                </>
              )}
              <th
                scope="col"
                className="sticky right-0 w-12 border-b border-zinc-200 bg-zinc-50 px-2 py-2 shadow-[-1px_0_0_0] shadow-zinc-200 dark:border-white/10 dark:bg-zinc-900 dark:shadow-white/10"
              >
                <span className="sr-only">{tc("actions")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {fields.map((field, index) => {
              const line = lines?.[index];
              const lineTotal = line
                ? dec(line.quantity).times(dec(line.unitPrice))
                : new Decimal(0);
              const lineErrors = errors.lines?.[index];
              // The first cell lines up with the header's first cell (`--row-start`).
              const cell =
                "border-b border-zinc-200 p-0 align-top first:pl-(--row-start) dark:border-white/10";
              const border = "border-r border-zinc-200 dark:border-white/10";
              return (
                <tr key={field.id} className="group">
                  <td className={clsx(cell, border)}>
                    <Controller
                      name={`lines.${index}.itemId`}
                      control={control}
                      render={({ field: f }) => (
                        <ItemField
                          seamless
                          priceKind={kind === "ar" ? "sales" : "purchase"}
                          label={t("item")}
                          value={f.value}
                          onChange={f.onChange}
                          onSelect={(item) => fillFromItem(index, item)}
                        />
                      )}
                    />
                  </td>
                  <td className={`${cell} ${border}`}>
                    <TextField
                      seamless
                      label={t("lineDescription")}
                      placeholder={t("lineDescription")}
                      error={lineErrors?.description?.message}
                      {...register(`lines.${index}.description`)}
                    />
                  </td>
                  <td className={`${cell} ${border}`}>
                    <TextField
                      seamless
                      align="right"
                      label={t("quantity")}
                      inputMode="decimal"
                      error={lineErrors?.quantity?.message}
                      {...register(`lines.${index}.quantity`)}
                    />
                  </td>
                  {pricing && (
                    <>
                      <td className={`${cell} ${border}`}>
                        <TextField
                          seamless
                          align="right"
                          label={t("unitPrice")}
                          inputMode="decimal"
                          error={lineErrors?.unitPrice?.message}
                          {...register(`lines.${index}.unitPrice`)}
                        />
                      </td>
                      <td className={clsx(cell, border)}>
                        <Controller
                          name={`lines.${index}.taxRateId`}
                          control={control}
                          render={({ field: f }) => (
                            <SelectField
                              seamless
                              label={t("tax")}
                              value={f.value}
                              onChange={f.onChange}
                              options={taxOptions}
                            />
                          )}
                        />
                      </td>
                      <td className={clsx(cell, border)}>
                        <LineAccount
                          index={index}
                          label={t(`lineAccount.${kind}`)}
                          options={accountChoices}
                          lockStocked={lockStockedAccount}
                          emptyText={tc("noResults")}
                        />
                      </td>
                      <td
                        className={`${cell} ${border} px-3 py-2 text-right font-semibold whitespace-nowrap text-zinc-900 tabular-nums dark:text-white`}
                      >
                        {formatMoney(lineTotal.toDecimalPlaces(2), currency)}
                      </td>
                    </>
                  )}
                  <td
                    className={`${cell} sticky right-0 bg-white text-center align-middle shadow-[-1px_0_0_0] shadow-zinc-200 dark:bg-zinc-900 dark:shadow-white/10`}
                  >
                    <button
                      type="button"
                      aria-label={t("removeLine")}
                      disabled={fields.length <= 1}
                      onClick={() => remove(index)}
                      className="focus-visible:outline-brand-600 rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-white/10 dark:hover:text-zinc-200"
                    >
                      <TrashIcon aria-hidden="true" className="size-4" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="py-2 pr-3 pl-(--row-start)">
        <Button variant="ghost" size="sm" onClick={() => append({ ...blankInvoiceLine })}>
          <PlusIcon aria-hidden="true" className="size-4" />
          {t("addLine")}
        </Button>
      </div>
      {typeof errors.lines?.message === "string" && (
        <p
          role="alert"
          className="text-danger-700 dark:text-danger-400 pr-6 pb-2 pl-[calc(var(--row-start)+1.5rem)] text-sm"
        >
          {errors.lines.message}
        </p>
      )}

      {pricing && (
        <div className="flex justify-end border-t border-zinc-200 px-6 py-5 dark:border-white/10">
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
      )}
    </>
  );
}

/** The account cell of one line; disabled while the line's item tracks stock and posts to the inventory account. */
function LineAccount({
  index,
  label,
  options,
  lockStocked,
  emptyText,
}: {
  index: number;
  label: string;
  options: { value: string; label: string }[];
  lockStocked: boolean;
  emptyText: string;
}) {
  const t = useTranslations("documents");
  const { control, setValue } = useFormContext<LinesFormValues>();
  const itemId = useWatch({ control, name: `lines.${index}.itemId` });
  const accountId = useWatch({ control, name: `lines.${index}.accountId` });
  const item = useApiQuery(
    "/v1/items/{id}",
    { id: itemId },
    (request) => sdk.items.getItem(request),
    { enabled: lockStocked && Boolean(itemId), staleTime: 5 * 60_000 },
  );
  const locked = lockStocked && Boolean(itemId) && item.data?.isStocked === true;

  // The API fills in the inventory account itself, so drop any account left from before.
  useEffect(() => {
    if (locked && accountId) setValue(`lines.${index}.accountId`, "");
  }, [locked, accountId, index, setValue]);

  return (
    <Controller
      name={`lines.${index}.accountId`}
      control={control}
      render={({ field: f }) => (
        <ComboboxField
          seamless
          label={label}
          value={locked ? "" : f.value}
          onChange={f.onChange}
          options={locked ? [{ value: "", label: t("accountInventory") }] : options}
          disabled={locked}
          emptyText={emptyText}
        />
      )}
    />
  );
}
