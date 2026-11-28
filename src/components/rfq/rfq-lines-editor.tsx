"use client";

import type { Item } from "@zerpto/sdk";
import { PlusIcon, TrashIcon } from "@heroicons/react/20/solid";
import clsx from "clsx";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { ItemField } from "@/components/finance/item-field";
import { Button } from "@/components/ui/button";
import { detailStyles } from "@/components/ui/detail";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { useWarehouses } from "@/lib/inventory";
import { blankRfqDelivery, blankRfqLine, type RfqValues } from "@/lib/validations/operations";

const th =
  "border-b border-zinc-200 px-3 py-2 text-left text-xs font-medium text-zinc-500 dark:border-white/10 dark:text-zinc-400";
const cell = `${detailStyles.editCell} border-r`;

/**
 * The items of a request, each with its delivery schedule: one or more deliveries of a quantity to
 * a warehouse on a date. A delivery without a warehouse or date takes the request's defaults.
 * Must be rendered inside a `FormProvider` of `RfqValues`.
 */
export function RfqLinesEditor({ error }: { error?: boolean }) {
  const t = useTranslations("rfq");
  const td = useTranslations("documents");
  const tc = useTranslations("common");
  const {
    register,
    control,
    setValue,
    formState: { errors },
  } = useFormContext<RfqValues>();
  const { fields, append, remove } = useFieldArray({ control, name: "lines" });

  function fillFromItem(index: number, item: Item | null) {
    if (!item) return;
    setValue(`lines.${index}.description`, item.name, { shouldValidate: true });
    if (item.unit) setValue(`lines.${index}.unit`, item.unit);
  }

  return (
    <>
      <div
        className={clsx(
          "overflow-x-auto border-t border-zinc-200 dark:border-white/10",
          error && "ring-danger-500 dark:ring-danger-400 ring-1 ring-inset",
        )}
      >
        <table className="w-full min-w-[78rem] border-separate border-spacing-0 text-sm">
          <thead className="bg-zinc-50 dark:bg-white/5">
            <tr>
              <th scope="col" className={`${th} w-[calc(15rem+var(--row-start))] pl-(--row-start)`}>
                {td("item")}
              </th>
              <th scope="col" className={`${th} w-52`}>
                {td("lineDescription")}
              </th>
              <th scope="col" className={`${th} w-52`}>
                {t("specification")}
              </th>
              <th scope="col" className={`${th} w-24`}>
                {t("unit")}
              </th>
              <th scope="col" className={th}>
                {t("deliveries")}
              </th>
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
              const lineErrors = errors.lines?.[index];
              return (
                <tr key={field.id}>
                  <td className={cell}>
                    <Controller
                      name={`lines.${index}.itemId`}
                      control={control}
                      render={({ field: f }) => (
                        <ItemField
                          seamless
                          priceKind="purchase"
                          label={td("item")}
                          value={f.value}
                          onChange={f.onChange}
                          onSelect={(item) => fillFromItem(index, item)}
                        />
                      )}
                    />
                  </td>
                  <td className={cell}>
                    <TextAreaField
                      seamless
                      label={td("lineDescription")}
                      placeholder={td("lineDescription")}
                      error={lineErrors?.description?.message}
                      {...register(`lines.${index}.description`)}
                    />
                  </td>
                  <td className={cell}>
                    <TextAreaField
                      seamless
                      label={t("specification")}
                      placeholder={t("specification")}
                      {...register(`lines.${index}.specification`)}
                    />
                  </td>
                  <td className={cell}>
                    <TextField
                      seamless
                      label={t("unit")}
                      placeholder={t("unitPlaceholder")}
                      {...register(`lines.${index}.unit`)}
                    />
                  </td>
                  <td className={cell}>
                    <DeliveriesEditor index={index} />
                  </td>
                  <td
                    className={`${cell} sticky right-0 bg-white text-center align-middle shadow-[-1px_0_0_0] shadow-zinc-200 dark:bg-zinc-900 dark:shadow-white/10`}
                  >
                    <button
                      type="button"
                      aria-label={td("removeLine")}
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
        <Button
          variant="ghost"
          size="sm"
          onClick={() => append({ ...blankRfqLine, deliveries: [{ ...blankRfqDelivery }] })}
        >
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
    </>
  );
}

/** The delivery rows of one item: quantity, warehouse (empty = default) and required date. */
function DeliveriesEditor({ index }: { index: number }) {
  const t = useTranslations("rfq");
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<RfqValues>();
  const { fields, append, remove } = useFieldArray({ control, name: `lines.${index}.deliveries` });
  const deliveries = useWatch({ control, name: `lines.${index}.deliveries` });
  const { options } = useWarehouses();
  const choices = useMemo(() => [{ value: "", label: t("useDefault") }, ...options], [options, t]);
  const total = useMemo(
    () =>
      (deliveries ?? []).reduce((sum, d) => {
        const value = (d.quantity ?? "").replace(",", ".");
        return /^\d+(\.\d+)?$/.test(value) ? sum.plus(value) : sum;
      }, new Decimal(0)),
    [deliveries],
  );
  const deliveryErrors = errors.lines?.[index]?.deliveries;

  return (
    <div>
      <div className="divide-y divide-zinc-200 dark:divide-white/10">
        {fields.map((field, j) => (
          <div key={field.id} className="flex items-start">
            <div className="w-24 shrink-0">
              <TextField
                seamless
                align="right"
                label={t("quantity")}
                placeholder={t("quantity")}
                inputMode="decimal"
                error={deliveryErrors?.[j]?.quantity?.message}
                {...register(`lines.${index}.deliveries.${j}.quantity`)}
              />
            </div>
            <div className="w-48 shrink-0 border-l border-zinc-200 dark:border-white/10">
              <Controller
                name={`lines.${index}.deliveries.${j}.warehouseId`}
                control={control}
                render={({ field: f }) => (
                  <SelectField
                    seamless
                    label={t("deliveryWarehouse")}
                    value={f.value}
                    onChange={f.onChange}
                    options={choices}
                  />
                )}
              />
            </div>
            <div className="w-40 shrink-0 border-l border-zinc-200 dark:border-white/10">
              <TextField
                seamless
                type="date"
                label={t("deliveryDate")}
                error={deliveryErrors?.[j]?.requiredDate?.message}
                {...register(`lines.${index}.deliveries.${j}.requiredDate`)}
              />
            </div>
            <button
              type="button"
              aria-label={t("removeDelivery")}
              disabled={fields.length <= 1}
              onClick={() => remove(j)}
              className="focus-visible:outline-brand-600 m-1 rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-white/10 dark:hover:text-zinc-200"
            >
              <TrashIcon aria-hidden="true" className="size-4" />
            </button>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-zinc-200 px-2 py-1 dark:border-white/10">
        <Button variant="ghost" size="sm" onClick={() => append({ ...blankRfqDelivery })}>
          <PlusIcon aria-hidden="true" className="size-4" />
          {t("addDelivery")}
        </Button>
        <span className="text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
          {t("totalQuantity")}: <span className="font-medium">{total.toString()}</span>
        </span>
      </div>
      {typeof deliveryErrors?.message === "string" && (
        <p role="alert" className="text-danger-700 dark:text-danger-400 px-3 pb-1 text-xs">
          {deliveryErrors.message}
        </p>
      )}
    </div>
  );
}
