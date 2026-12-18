"use client";

// The lines of a dummy order as an editable table: each item with its stock and last price under
// it, a tax rate per line, and the totals by rate.

import { DocCard, type EditableColumn, EditableTable, MoneyField, TableTotals } from "@zerpto/ui";
import type Decimal from "decimal.js";
import { useFormatter, useTranslations } from "next-intl";
import Image from "next/image";
import {
  Controller,
  type UseFieldArrayReturn,
  type UseFormReturn,
  useWatch,
} from "react-hook-form";
import { ComboboxField } from "@/components/ui/combobox-field";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { ITEM_BY_SKU, type SampleItem, TAX_RATES } from "./items-data";
import { tableCardBody } from "./line-table";
import { moneyPlaces } from "./money-places";
import { BASE_CURRENCY, blankLine, lineAmount, totalsOf } from "./order-form-data";
import type { OrderValues } from "./order-schema";

export type LineHint = { text: string; warning?: string };

export function OrderLinesCard({
  form,
  lineArray: { fields, append, remove },
  items,
  priceOf,
  hintOf,
  money,
}: {
  form: UseFormReturn<OrderValues>;
  lineArray: UseFieldArrayReturn<OrderValues, "lines">;
  /** What can be ordered. */
  items: SampleItem[];
  /** The item's own price, in the base currency. */
  priceOf: (item: SampleItem) => string;
  /** The small print under a line's item: stock and last price. */
  hintOf: (sku: string, qty: string) => LineHint;
  money: (value: Decimal) => string;
}) {
  const t = useTranslations("dummy.orderForm");
  const tf = useTranslations("dummy.poForm");
  const tp = useTranslations("dummy.po");
  const format = useFormatter();
  const {
    control,
    register,
    setValue,
    formState: { errors, isSubmitted },
  } = form;
  const [lines, currency] = useWatch({ control, name: ["lines", "currency"] });
  const totals = totalsOf(lines, currency);
  const lineErrors = errors.lines;

  const options = items.map((item) => ({
    value: item.sku,
    label: item.name,
    description: item.sku,
    media: item.picture ? (
      <Image
        src={item.picture}
        alt=""
        width={24}
        height={24}
        unoptimized
        className="rounded-[5px]"
      />
    ) : undefined,
  }));

  const columns: EditableColumn<(typeof fields)[number]>[] = [
    {
      id: "item",
      header: tp("item"),
      frozen: true,
      cell: ({ index }) => {
        const line = lines[index];
        const hint = line?.item ? hintOf(line.item, line.qty) : undefined;
        return (
          <>
            <Controller
              name={`lines.${index}.item`}
              control={control}
              render={({ field, fieldState }) => (
                <ComboboxField
                  seamless
                  label={tp("item")}
                  value={field.value}
                  onChange={(sku) => {
                    field.onChange(sku);
                    const item = ITEM_BY_SKU.get(sku);
                    if (!item) return;
                    const opts = { shouldValidate: isSubmitted };
                    setValue(`lines.${index}.description`, item.name, opts);
                    setValue(`lines.${index}.unit`, item.unit, opts);
                    // Item prices are in the base currency only: nothing is converted.
                    setValue(
                      `lines.${index}.price`,
                      currency === BASE_CURRENCY ? priceOf(item) : "",
                      opts,
                    );
                    setValue(`lines.${index}.tax`, item.taxRate);
                  }}
                  options={options}
                  placeholder={tf("itemPlaceholder")}
                  emptyText={tf("noItems")}
                  error={fieldState.error?.message}
                />
              )}
            />
            {hint && (
              <p className="px-3 pb-1.5 text-xs whitespace-normal text-zinc-500 dark:text-zinc-400">
                {hint.text}
                {hint.warning && (
                  <span className="block font-medium text-amber-700 dark:text-amber-300">
                    {hint.warning}
                  </span>
                )}
              </p>
            )}
          </>
        );
      },
    },
    {
      id: "description",
      header: tf("description"),
      // Multi-line: the text wraps in a fixed width and the box grows taller as it fills.
      cell: ({ index }) => (
        <div className="w-64">
          <TextAreaField
            seamless
            label={tf("description")}
            error={lineErrors?.[index]?.description?.message}
            {...register(`lines.${index}.description`)}
          />
        </div>
      ),
    },
    {
      id: "qty",
      header: tp("qty"),
      align: "right",
      className: "w-24",
      cell: ({ index }) => (
        <TextField
          seamless
          align="right"
          inputMode="decimal"
          label={tp("qty")}
          error={lineErrors?.[index]?.qty?.message}
          {...register(`lines.${index}.qty`)}
        />
      ),
    },
    {
      id: "unit",
      header: tf("unit"),
      className: "w-24",
      cell: ({ index }) => (
        <TextField seamless label={tf("unit")} {...register(`lines.${index}.unit`)} />
      ),
    },
    {
      id: "price",
      header: tp("unitPrice", { currency }),
      align: "right",
      className: "w-44",
      cell: ({ index }) => (
        <Controller
          name={`lines.${index}.price`}
          control={control}
          render={({ field, fieldState }) => (
            <MoneyField
              seamless
              label={tp("unitPrice", { currency })}
              currency={currency}
              decimals={moneyPlaces(currency)}
              error={fieldState.error?.message}
              name={field.name}
              ref={field.ref}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
            />
          )}
        />
      ),
    },
    {
      id: "tax",
      header: tp("tax"),
      className: "w-36",
      cell: ({ index }) => (
        <Controller
          name={`lines.${index}.tax`}
          control={control}
          render={({ field }) => (
            <SelectField
              seamless
              label={tp("tax")}
              value={field.value}
              onChange={field.onChange}
              options={TAX_RATES}
            />
          )}
        />
      ),
    },
    {
      id: "amount",
      header: tp("amount", { currency }),
      align: "right",
      className: "w-40",
      cell: ({ index }) => (
        <span className="block px-3 py-2 font-medium text-zinc-900 dark:text-white">
          {lines[index] ? format.number(lineAmount(lines[index]).toNumber()) : "—"}
        </span>
      ),
    },
  ];

  return (
    <DocCard
      title={tp("items")}
      subtitle={[
        tp("lineCount", { count: fields.length }),
        currency !== BASE_CURRENCY && t("notConverted", { currency }),
      ]
        .filter(Boolean)
        .join(" · ")}
      bodyClassName={tableCardBody}
    >
      <EditableTable
        columns={columns}
        rows={fields}
        rowKey={(row) => row.id}
        onAddRow={() => append({ ...blankLine })}
        onRemoveRow={remove}
        addLabel={tf("addLine")}
        frozenWidth="18rem"
        error={lineErrors?.root?.message ?? lineErrors?.message}
        footer={
          <TableTotals
            rows={[
              { label: tp("subtotal"), value: money(totals.subtotal) },
              ...totals.taxes.map((tax) => ({
                label: TAX_RATES.find((rate) => rate.value === tax.id)?.label ?? tax.id,
                value: money(tax.amount),
              })),
              { label: tp("total"), value: money(totals.total), strong: true },
            ]}
          />
        }
      />
    </DocCard>
  );
}
