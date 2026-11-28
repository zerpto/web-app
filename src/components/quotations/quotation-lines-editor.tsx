"use client";

import { Disclosure, DisclosureButton, DisclosurePanel } from "@headlessui/react";
import { ChevronRightIcon, PlusIcon, TrashIcon } from "@heroicons/react/20/solid";
import type { Item } from "@zerpto/sdk";
import clsx from "clsx";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { ItemField } from "@/components/finance/item-field";
import { Button } from "@/components/ui/button";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { Section, detailStyles } from "@/components/ui/detail";
import { SelectField, type SelectOption } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { dec, previewTotals, taxLabel, useTaxRates } from "@/lib/finance";
import { ratePercent, useFormatMoney } from "@/lib/format";
import {
  blankQuotationDelivery,
  blankQuotationLine,
  type QuotationLineValues,
  type QuotationValues,
} from "@/lib/validations/quotation";

const th =
  "border-b border-zinc-200 px-3 py-2 text-left text-xs font-medium text-zinc-500 dark:border-white/10 dark:text-zinc-400";
const cell = `${detailStyles.editCell} border-r`;
const iconButton =
  "focus-visible:outline-brand-600 rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-white/10 dark:hover:text-zinc-200";

/** What a line offers in total: its deliveries' offered quantities (empty = as requested), or its plain quantity. */
function offeredQuantity(line: QuotationLineValues) {
  if (line.deliveries.length === 0) return dec(line.quantity);
  return line.deliveries.reduce(
    (sum, d) => (d.notQuoted ? sum : sum.plus(dec(d.quantityOffered || d.requestedQuantity))),
    new Decimal(0),
  );
}

/**
 * The items of a quotation as a compact table, one row per item with its price and tax. A row
 * opens to show the rest: specification, minimum order, lead time, the buyer's item numbers,
 * volume tiers and the deliveries asked for. Totals underneath are a live estimate.
 * Must be rendered inside a `FormProvider` of `QuotationValues`.
 */
export function QuotationLinesEditor() {
  const t = useTranslations("quotation");
  const td = useTranslations("documents");
  const tr = useTranslations("rfq");
  const tc = useTranslations("common");
  const formatMoney = useFormatMoney();
  const {
    control,
    formState: { errors },
  } = useFormContext<QuotationValues>();
  const { fields, append, remove } = useFieldArray({ control, name: "lines" });
  const lines = useWatch({ control, name: "lines" });
  const currency = useWatch({ control, name: "currency" });
  const freightCost = useWatch({ control, name: "freightCost" });
  const freightIncluded = useWatch({ control, name: "freightIncludedInPrice" });
  const { taxRates, byId: taxById } = useTaxRates();

  const taxOptions = useMemo(
    () => [
      { value: "", label: td("noTax") },
      ...taxRates
        .filter((rate) => rate.status === "active")
        .map((rate) => ({ value: rate.id, label: taxLabel(rate) })),
    ],
    [taxRates, td],
  );

  // A tax-included price is turned back into its net price so the shared preview adds tax once.
  const totals = useMemo(() => {
    const drafts = (lines ?? []).map((line) => {
      const rate = line.taxRateId ? taxById.get(line.taxRateId) : undefined;
      const price = dec(line.unitPrice);
      const net =
        line.taxIncluded && rate ? price.div(ratePercent(rate.rate).div(100).plus(1)) : price;
      return {
        quantity: offeredQuantity(line).toString(),
        unitPrice: net.toString(),
        taxRateId: line.taxRateId,
      };
    });
    const preview = previewTotals(drafts, taxById);
    const freight = freightIncluded ? new Decimal(0) : dec(freightCost);
    return { ...preview, freight, landed: preview.total.plus(freight) };
  }, [lines, taxById, freightCost, freightIncluded]);

  return (
    <>
      <div className="overflow-x-auto border-t border-zinc-200 dark:border-white/10">
        <table className="w-full min-w-[66rem] border-separate border-spacing-0 text-sm">
          <thead className="bg-zinc-50 dark:bg-white/5">
            <tr>
              <th scope="col" className={`${th} w-[calc(15rem+var(--row-start))] pl-(--row-start)`}>
                {td("item")}
              </th>
              <th scope="col" className={th}>
                {td("lineDescription")}
              </th>
              <th scope="col" className={`${th} w-24 text-right`}>
                {td("quantity")}
              </th>
              <th scope="col" className={`${th} w-20`}>
                {tr("unit")}
              </th>
              <th scope="col" className={`${th} w-36 text-right`}>
                {td("unitPrice")}
              </th>
              <th scope="col" className={`${th} w-40`}>
                {td("tax")}
              </th>
              <th scope="col" className={`${th} w-36 text-right`}>
                {td("lineTotal")}
              </th>
              <th
                scope="col"
                className="sticky right-0 w-20 border-b border-zinc-200 bg-zinc-50 px-2 py-2 shadow-[-1px_0_0_0] shadow-zinc-200 dark:border-white/10 dark:bg-zinc-900 dark:shadow-white/10"
              >
                <span className="sr-only">{tc("actions")}</span>
              </th>
            </tr>
          </thead>
          {fields.map((field, index) => (
            <LineRows
              key={field.id}
              index={index}
              line={lines?.[index]}
              taxOptions={taxOptions}
              canRemove={fields.length > 1}
              onRemove={() => remove(index)}
            />
          ))}
        </table>
      </div>
      <div className="py-2 pr-3 pl-(--row-start)">
        <Button variant="ghost" size="sm" onClick={() => append({ ...blankQuotationLine })}>
          <PlusIcon aria-hidden="true" className="size-4" />
          {t("addItem")}
        </Button>
      </div>
      {typeof errors.lines?.message === "string" && (
        <p
          role="alert"
          className="text-danger-700 dark:text-danger-400 pr-(--gutter) pb-2 pl-(--row-start) text-sm"
        >
          {errors.lines.message}
        </p>
      )}

      <div className="flex justify-end border-t border-zinc-200 py-3 pr-(--gutter) pl-(--row-start) dark:border-white/10">
        <dl className="w-full max-w-xs space-y-2 text-sm">
          <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
            <dt>{td("subtotal")}</dt>
            <dd className="tabular-nums">{formatMoney(totals.subtotal, currency)}</dd>
          </div>
          <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
            <dt>{td("taxTotal")}</dt>
            <dd className="tabular-nums">{formatMoney(totals.tax, currency)}</dd>
          </div>
          <div className="flex justify-between text-zinc-600 dark:text-zinc-400">
            <dt>{tr("freightRow")}</dt>
            <dd className="tabular-nums">
              {freightIncluded
                ? tr("freightBundled")
                : freightCost
                  ? formatMoney(totals.freight, currency)
                  : "—"}
            </dd>
          </div>
          <div className="flex justify-between border-t border-zinc-200 pt-3 text-base font-semibold text-zinc-900 dark:border-white/10 dark:text-white">
            <dt>{tr("totalLanded")}</dt>
            <dd className="tabular-nums">{formatMoney(totals.landed, currency)}</dd>
          </div>
          <p className="pt-1 text-xs text-zinc-500 dark:text-zinc-400">{td("estimateNote")}</p>
        </dl>
      </div>
    </>
  );
}

/** One item: its main row, and an expandable row with everything else. */
function LineRows({
  index,
  line,
  taxOptions,
  canRemove,
  onRemove,
}: {
  index: number;
  line: QuotationLineValues | undefined;
  taxOptions: SelectOption<string>[];
  canRemove: boolean;
  onRemove: () => void;
}) {
  const t = useTranslations("quotation");
  const td = useTranslations("documents");
  const tr = useTranslations("rfq");
  const formatMoney = useFormatMoney();
  const {
    register,
    control,
    setValue,
    getValues,
    formState: { errors },
  } = useFormContext<QuotationValues>();
  const currency = useWatch({ control, name: "currency" });
  const lineErrors = errors.lines?.[index];
  const hasDeliveries = (line?.deliveries.length ?? 0) > 0;
  const quantity = line ? offeredQuantity(line) : new Decimal(0);
  const amount = quantity.times(dec(line?.unitPrice));
  // How much sits behind the toggle, so a closed row still shows there is more.
  const extras =
    (line?.deliveries.length ?? 0) +
    (line?.priceBreaks.length ?? 0) +
    [
      line?.specification,
      line?.moq,
      line?.leadTimeDays,
      line?.rfqItemNo,
      line?.alternativeForItemNo,
    ].filter(Boolean).length;
  // A row with an error inside its details opens by itself.
  const detailError = Boolean(
    lineErrors &&
    (lineErrors.deliveries ||
      lineErrors.priceBreaks ||
      lineErrors.moq ||
      lineErrors.leadTimeDays ||
      lineErrors.rfqItemNo ||
      lineErrors.alternativeForItemNo),
  );

  function fillFromItem(item: Item | null) {
    if (!item) return;
    setValue(`lines.${index}.description`, item.name, { shouldValidate: true });
    if (item.unit) setValue(`lines.${index}.unit`, item.unit);
    const price = item.salesPrice;
    if (price && price.currency === getValues("currency")) {
      setValue(`lines.${index}.unitPrice`, price.amount, { shouldValidate: true });
    }
    setValue(`lines.${index}.taxRateId`, item.taxRateId ?? "");
  }

  return (
    <Disclosure as="tbody" defaultOpen={hasDeliveries}>
      {({ open }) => {
        const shown = open || detailError;
        return (
          <>
            <tr>
              <td className={cell}>
                <Controller
                  name={`lines.${index}.itemId`}
                  control={control}
                  render={({ field }) => (
                    <ItemField
                      seamless
                      priceKind="sales"
                      label={td("item")}
                      value={field.value}
                      onChange={field.onChange}
                      onSelect={fillFromItem}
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
                {hasDeliveries ? (
                  <span
                    title={t("fromDeliveries")}
                    className="block px-3 py-2 text-right text-zinc-500 tabular-nums dark:text-zinc-400"
                  >
                    {quantity.toString()}
                  </span>
                ) : (
                  <TextField
                    seamless
                    align="right"
                    label={td("quantity")}
                    inputMode="decimal"
                    error={lineErrors?.quantity?.message}
                    {...register(`lines.${index}.quantity`)}
                  />
                )}
              </td>
              <td className={cell}>
                <TextField
                  seamless
                  label={tr("unit")}
                  placeholder={tr("unitPlaceholder")}
                  {...register(`lines.${index}.unit`)}
                />
              </td>
              <td className={cell}>
                <TextField
                  seamless
                  align="right"
                  label={td("unitPrice")}
                  placeholder="—"
                  inputMode="decimal"
                  error={lineErrors?.unitPrice?.message}
                  {...register(`lines.${index}.unitPrice`)}
                />
              </td>
              <td className={cell}>
                <Controller
                  name={`lines.${index}.taxRateId`}
                  control={control}
                  render={({ field }) => (
                    <SelectField
                      seamless
                      label={td("tax")}
                      value={field.value}
                      onChange={field.onChange}
                      options={taxOptions}
                    />
                  )}
                />
                {lineErrors?.taxRateId?.message && (
                  <p
                    role="alert"
                    className="text-danger-700 dark:text-danger-400 px-3 pb-1 text-xs"
                  >
                    {lineErrors.taxRateId.message}
                  </p>
                )}
              </td>
              <td
                className={`${cell} px-3 py-2 text-right font-semibold whitespace-nowrap text-zinc-900 tabular-nums dark:text-white`}
              >
                {line?.unitPrice ? formatMoney(amount.toDecimalPlaces(2), currency) : "—"}
              </td>
              <td
                className={`${detailStyles.editCell} sticky right-0 bg-white text-center align-middle shadow-[-1px_0_0_0] shadow-zinc-200 dark:bg-zinc-900 dark:shadow-white/10`}
              >
                <span className="inline-flex items-center">
                  <DisclosureButton
                    aria-label={t("toggleDetails", { n: index + 1 })}
                    className={clsx(iconButton, "relative")}
                  >
                    <ChevronRightIcon
                      aria-hidden="true"
                      className={clsx("size-4 transition-transform", shown && "rotate-90")}
                    />
                    {extras > 0 && !shown && (
                      <span className="bg-brand-600 absolute top-0.5 right-0.5 size-1.5 rounded-full" />
                    )}
                  </DisclosureButton>
                  <button
                    type="button"
                    aria-label={td("removeLine")}
                    disabled={!canRemove}
                    onClick={onRemove}
                    className={iconButton}
                  >
                    <TrashIcon aria-hidden="true" className="size-4" />
                  </button>
                </span>
              </td>
            </tr>
            {/* Always mounted so it can animate; `inert` keeps a closed row out of the tab order. */}
            <DisclosurePanel as="tr" static inert={!shown}>
              <td colSpan={8} className="p-0">
                <div
                  className={clsx(
                    "grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none",
                    shown ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                  )}
                >
                  <div className="overflow-hidden">
                    <LineDetails index={index} />
                  </div>
                </div>
              </td>
            </DisclosurePanel>
          </>
        );
      }}
    </Disclosure>
  );
}

/** The expanded part of a row: terms of the item, the deliveries asked for, and volume tiers. */
function LineDetails({ index }: { index: number }) {
  const t = useTranslations("quotation");
  const tr = useTranslations("rfq");
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<QuotationValues>();
  const lineErrors = errors.lines?.[index];
  const tiers = useFieldArray({ control, name: `lines.${index}.priceBreaks` });
  const deliveries = useFieldArray({ control, name: `lines.${index}.deliveries` });

  return (
    <div className="border-b border-zinc-200 bg-zinc-50 dark:border-white/10 dark:bg-white/[0.03]">
      <Section.Content className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="sm:col-span-2 lg:col-span-6">
          <TextAreaField
            label={tr("specification")}
            rows={2}
            {...register(`lines.${index}.specification`)}
          />
        </div>
        <TextField
          label={tr("moq")}
          inputMode="decimal"
          align="right"
          error={lineErrors?.moq?.message}
          {...register(`lines.${index}.moq`)}
        />
        <TextField
          label={tr("lineLeadTime")}
          inputMode="numeric"
          align="right"
          error={lineErrors?.leadTimeDays?.message}
          {...register(`lines.${index}.leadTimeDays`)}
        />
        <TextField
          label={t("rfqItemNo")}
          inputMode="numeric"
          align="right"
          error={lineErrors?.rfqItemNo?.message}
          {...register(`lines.${index}.rfqItemNo`)}
        />
        <TextField
          label={t("alternativeFor")}
          inputMode="numeric"
          align="right"
          error={lineErrors?.alternativeForItemNo?.message}
          {...register(`lines.${index}.alternativeForItemNo`)}
        />
        <div className="flex items-end pb-2 lg:col-span-2">
          <Controller
            name={`lines.${index}.taxIncluded`}
            control={control}
            render={({ field }) => (
              <CheckboxField
                label={tr("taxIncluded")}
                checked={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </div>
      </Section.Content>

      <Section.Content className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 py-2 dark:border-white/10">
        <div>
          <p className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
            {t("deliveries")}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("deliveriesHint")}</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => deliveries.append({ ...blankQuotationDelivery })}
        >
          <PlusIcon aria-hidden="true" className="size-4" />
          {t("addDelivery")}
        </Button>
      </Section.Content>
      {deliveries.fields.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[60rem] border-separate border-spacing-0 bg-white text-sm dark:bg-zinc-900">
            <thead className="bg-zinc-50 dark:bg-white/5">
              <tr>
                <th className={`${th} border-t pl-(--row-start)`}>{t("shipToName")}</th>
                <th className={`${th} border-t`}>{t("shipToAddress")}</th>
                <th className={`${th} w-28 border-t text-right`}>{t("requestedQuantity")}</th>
                <th className={`${th} w-40 border-t`}>{t("requestedDate")}</th>
                <th className={`${th} w-28 border-t`}>{t("notQuoted")}</th>
                <th className={`${th} w-28 border-t text-right`}>{tr("quantityOffered")}</th>
                <th className={`${th} w-40 border-t`}>{tr("promisedDate")}</th>
                <th className={`${th} w-12 border-t pr-(--gutter)`}>
                  <span className="sr-only">{tr("removeDelivery")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {deliveries.fields.map((delivery, row) => (
                <DeliveryRow
                  key={delivery.id}
                  index={index}
                  row={row}
                  onRemove={() => deliveries.remove(row)}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Section.Content className="space-y-2 border-t border-zinc-200 dark:border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
              {tr("priceBreaks")}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{tr("priceBreaksHint")}</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => tiers.append({ minQuantity: "", unitPrice: "" })}
          >
            <PlusIcon aria-hidden="true" className="size-4" />
            {tr("addTier")}
          </Button>
        </div>
        {tiers.fields.map((tier, j) => (
          <div key={tier.id} className="flex items-start gap-2">
            <div className="w-40">
              <TextField
                label={tr("fromQuantity")}
                compact
                align="right"
                inputMode="decimal"
                placeholder={tr("fromQuantity")}
                error={lineErrors?.priceBreaks?.[j]?.minQuantity?.message}
                {...register(`lines.${index}.priceBreaks.${j}.minQuantity`)}
              />
            </div>
            <div className="w-44">
              <TextField
                label={tr("unitPrice")}
                compact
                align="right"
                inputMode="decimal"
                placeholder={tr("unitPrice")}
                error={lineErrors?.priceBreaks?.[j]?.unitPrice?.message}
                {...register(`lines.${index}.priceBreaks.${j}.unitPrice`)}
              />
            </div>
            <button
              type="button"
              aria-label={tr("removeTier")}
              onClick={() => tiers.remove(j)}
              className={clsx(iconButton, "mt-0.5")}
            >
              <TrashIcon aria-hidden="true" className="size-4" />
            </button>
          </div>
        ))}
      </Section.Content>
    </div>
  );
}

/** One delivery the buyer asked for and the answer to it. An empty offer means "as requested". */
function DeliveryRow({
  index,
  row,
  onRemove,
}: {
  index: number;
  row: number;
  onRemove: () => void;
}) {
  const t = useTranslations("quotation");
  const tr = useTranslations("rfq");
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<QuotationValues>();
  const name = `lines.${index}.deliveries.${row}` as const;
  const rowErrors = errors.lines?.[index]?.deliveries?.[row];
  const notQuoted = useWatch({ control, name: `${name}.notQuoted` });
  const requested = useWatch({ control, name: `${name}.requestedQuantity` });

  return (
    <tr>
      <td className={cell}>
        <TextField seamless label={t("shipToName")} {...register(`${name}.shipToName`)} />
      </td>
      <td className={cell}>
        <TextAreaField seamless label={t("shipToAddress")} {...register(`${name}.shipToAddress`)} />
      </td>
      <td className={cell}>
        <TextField
          seamless
          align="right"
          label={t("requestedQuantity")}
          inputMode="decimal"
          error={rowErrors?.requestedQuantity?.message}
          {...register(`${name}.requestedQuantity`)}
        />
      </td>
      <td className={cell}>
        <TextField
          seamless
          type="date"
          label={t("requestedDate")}
          {...register(`${name}.requestedDate`)}
        />
      </td>
      <td className={`${cell} px-3 py-2`}>
        <Controller
          name={`${name}.notQuoted`}
          control={control}
          render={({ field }) => (
            <CheckboxField
              label={<span className="sr-only">{t("notQuoted")}</span>}
              checked={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </td>
      <td className={cell}>
        <TextField
          seamless
          align="right"
          label={tr("quantityOffered")}
          inputMode="decimal"
          placeholder={notQuoted ? "—" : requested || "—"}
          disabled={notQuoted}
          error={rowErrors?.quantityOffered?.message}
          {...register(`${name}.quantityOffered`)}
        />
      </td>
      <td className={cell}>
        <TextField
          seamless
          type="date"
          label={tr("promisedDate")}
          disabled={notQuoted}
          {...register(`${name}.promisedDate`)}
        />
      </td>
      <td className={`${detailStyles.editCell} pr-(--gutter) text-center align-middle`}>
        <button
          type="button"
          aria-label={tr("removeDelivery")}
          onClick={onRemove}
          className={iconButton}
        >
          <TrashIcon aria-hidden="true" className="size-4" />
        </button>
      </td>
    </tr>
  );
}
