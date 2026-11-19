"use client";

import { PlusIcon, TrashIcon } from "@heroicons/react/20/solid";
import type { Item } from "@zerpto/sdk";
import { useTranslations } from "next-intl";
import { Controller, useFieldArray, useFormContext, useWatch, type Control } from "react-hook-form";
import { ItemField } from "@/components/finance/item-field";
import { Button } from "@/components/ui/button";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { Section, detailStyles } from "@/components/ui/detail";
import { SelectField, type SelectOption } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { blankQuotationDelivery, type QuotationValues } from "@/lib/validations/quotation";

const th = `${detailStyles.th} first:pl-(--row-start)`;
const td = `${detailStyles.td} align-top first:pl-(--row-start)`;

/**
 * One line of a quotation: what is offered, its price and tax, minimum order, volume tiers, and
 * the deliveries the buyer asked for with what is offered against each. A line with no deliveries
 * is a plain quantity. Inside a `FormProvider` of `QuotationValues`.
 */
export function QuotationLineSection({
  index,
  taxOptions,
  onRemove,
  canRemove,
}: {
  index: number;
  taxOptions: SelectOption<string>[];
  onRemove: () => void;
  canRemove: boolean;
}) {
  const t = useTranslations("quotation");
  const tr = useTranslations("rfq");
  const td_ = useTranslations("documents");
  const {
    register,
    control,
    setValue,
    getValues,
    formState: { errors },
  } = useFormContext<QuotationValues>();
  const lineErrors = errors.lines?.[index];
  const tiers = useFieldArray({ control, name: `lines.${index}.priceBreaks` });
  const deliveries = useFieldArray({ control, name: `lines.${index}.deliveries` });
  const title = useWatch({ control, name: `lines.${index}.description` });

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
    <Section
      title={`${index + 1}. ${title || t("newItem")}`}
      actions={
        canRemove && (
          <Button variant="ghost" size="sm" onClick={onRemove}>
            <TrashIcon aria-hidden="true" className="size-4" />
            {t("removeItem")}
          </Button>
        )
      }
    >
      <Section.Content className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Controller
          name={`lines.${index}.itemId`}
          control={control}
          render={({ field }) => (
            <ItemField
              compact={false}
              priceKind="sales"
              label={td_("item")}
              value={field.value}
              onChange={field.onChange}
              onSelect={fillFromItem}
            />
          )}
        />
        <div className="lg:col-span-2">
          <TextField
            label={td_("lineDescription")}
            error={lineErrors?.description?.message}
            {...register(`lines.${index}.description`)}
          />
        </div>
        <TextField label={tr("unit")} {...register(`lines.${index}.unit`)} />
        <div className="sm:col-span-2 lg:col-span-4">
          <TextAreaField
            label={tr("specification")}
            rows={2}
            {...register(`lines.${index}.specification`)}
          />
        </div>

        <TextField
          label={tr("unitPrice")}
          hint={t("unitPriceHint")}
          inputMode="decimal"
          error={lineErrors?.unitPrice?.message}
          {...register(`lines.${index}.unitPrice`)}
        />
        <Controller
          name={`lines.${index}.taxRateId`}
          control={control}
          render={({ field }) => (
            <SelectField
              label={tr("taxRate")}
              value={field.value}
              onChange={field.onChange}
              options={taxOptions}
              error={lineErrors?.taxRateId?.message}
            />
          )}
        />
        <TextField
          label={tr("moq")}
          inputMode="decimal"
          error={lineErrors?.moq?.message}
          {...register(`lines.${index}.moq`)}
        />
        <TextField
          label={tr("lineLeadTime")}
          inputMode="numeric"
          error={lineErrors?.leadTimeDays?.message}
          {...register(`lines.${index}.leadTimeDays`)}
        />
        <div className="flex items-end pb-2">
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
        <TextField
          label={t("rfqItemNo")}
          hint={t("rfqItemNoHint")}
          inputMode="numeric"
          error={lineErrors?.rfqItemNo?.message}
          {...register(`lines.${index}.rfqItemNo`)}
        />
        <TextField
          label={t("alternativeFor")}
          hint={t("alternativeForHint")}
          inputMode="numeric"
          error={lineErrors?.alternativeForItemNo?.message}
          {...register(`lines.${index}.alternativeForItemNo`)}
        />
        {deliveries.fields.length === 0 && (
          <TextField
            label={t("quantity")}
            hint={t("quantityHint")}
            inputMode="decimal"
            align="right"
            error={lineErrors?.quantity?.message}
            {...register(`lines.${index}.quantity`)}
          />
        )}
      </Section.Content>

      <div className="border-t border-zinc-200 dark:border-white/10">
        <div className="flex items-center justify-between gap-3 pt-3 pr-(--gutter) pl-(--row-start)">
          <div>
            <h4 className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
              {t("deliveries")}
            </h4>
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
        </div>
        {deliveries.fields.length > 0 && (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[68rem] text-sm">
              <thead className="text-left text-zinc-500 dark:text-zinc-400">
                <tr>
                  <th className={th}>{t("shipToName")}</th>
                  <th className={th}>{t("shipToAddress")}</th>
                  <th className={`${th} w-28`}>{t("requestedQuantity")}</th>
                  <th className={`${th} w-40`}>{t("requestedDate")}</th>
                  <th className={`${th} w-28`}>{t("notQuoted")}</th>
                  <th className={`${th} w-28`}>{tr("quantityOffered")}</th>
                  <th className={`${th} w-40`}>{tr("promisedDate")}</th>
                  <th className={`${th} w-10`}>
                    <span className="sr-only">{tr("removeDelivery")}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
                {deliveries.fields.map((delivery, j) => (
                  <DeliveryRow
                    key={delivery.id}
                    control={control}
                    index={index}
                    row={j}
                    onRemove={() => deliveries.remove(j)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        )}
        {typeof lineErrors?.deliveries?.message === "string" && (
          <p
            role="alert"
            className="text-danger-700 dark:text-danger-400 pr-(--gutter) pb-2 pl-(--row-start) text-sm"
          >
            {lineErrors.deliveries.message}
          </p>
        )}
      </div>

      <Section.Content className="space-y-2 border-t border-zinc-200 dark:border-white/10">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h4 className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
              {tr("priceBreaks")}
            </h4>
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
              className="focus-visible:outline-brand-600 mt-0.5 rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 focus-visible:outline-2 dark:hover:bg-white/10 dark:hover:text-zinc-200"
            >
              <TrashIcon aria-hidden="true" className="size-4" />
            </button>
          </div>
        ))}
      </Section.Content>
    </Section>
  );
}

/** One requested delivery and the answer to it; a delivery marked not quoted has no offer. */
function DeliveryRow({
  control,
  index,
  row,
  onRemove,
}: {
  control: Control<QuotationValues>;
  index: number;
  row: number;
  onRemove: () => void;
}) {
  const t = useTranslations("quotation");
  const tr = useTranslations("rfq");
  const {
    register,
    formState: { errors },
  } = useFormContext<QuotationValues>();
  const rowErrors = errors.lines?.[index]?.deliveries?.[row];
  const notQuoted = useWatch({ control, name: `lines.${index}.deliveries.${row}.notQuoted` });
  const name = `lines.${index}.deliveries.${row}` as const;

  return (
    <tr>
      <td className={td}>
        <TextField label={t("shipToName")} compact {...register(`${name}.shipToName`)} />
      </td>
      <td className={td}>
        <TextField label={t("shipToAddress")} compact {...register(`${name}.shipToAddress`)} />
      </td>
      <td className={td}>
        <TextField
          label={t("requestedQuantity")}
          compact
          align="right"
          inputMode="decimal"
          error={rowErrors?.requestedQuantity?.message}
          {...register(`${name}.requestedQuantity`)}
        />
      </td>
      <td className={td}>
        <TextField
          label={t("requestedDate")}
          compact
          type="date"
          {...register(`${name}.requestedDate`)}
        />
      </td>
      <td className={`${td} pt-3`}>
        <Controller
          name={`${name}.notQuoted`}
          control={control}
          render={({ field }) => (
            <CheckboxField label={t("notQuoted")} checked={field.value} onChange={field.onChange} />
          )}
        />
      </td>
      <td className={td}>
        <TextField
          label={tr("quantityOffered")}
          compact
          align="right"
          inputMode="decimal"
          disabled={notQuoted}
          error={rowErrors?.quantityOffered?.message}
          {...register(`${name}.quantityOffered`)}
        />
      </td>
      <td className={td}>
        <TextField
          label={tr("promisedDate")}
          compact
          type="date"
          disabled={notQuoted}
          {...register(`${name}.promisedDate`)}
        />
      </td>
      <td className={`${td} pt-2.5`}>
        <button
          type="button"
          aria-label={tr("removeDelivery")}
          onClick={onRemove}
          className="focus-visible:outline-brand-600 rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 focus-visible:outline-2 dark:hover:bg-white/10 dark:hover:text-zinc-200"
        >
          <TrashIcon aria-hidden="true" className="size-4" />
        </button>
      </td>
    </tr>
  );
}
