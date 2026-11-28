"use client";

import { PlusIcon, TrashIcon } from "@heroicons/react/20/solid";
import { useTranslations } from "next-intl";
import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { SplitSection } from "@/components/files/split-form";
import { Section, detailStyles } from "@/components/ui/detail";
import { SelectField, type SelectOption } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { useFormatDay } from "@/lib/format";
import { useWarehouses } from "@/lib/inventory";
import type { Rfq } from "@/lib/rfq";
import type { RfqQuoteValues } from "@/lib/validations/operations";

/**
 * What a vendor answered for one request line: its price and tax, minimum order, volume tiers and
 * the deliveries it offers against the ones that were requested. Inside a `FormProvider`.
 */
export function QuoteLineSection({
  index,
  line,
  taxOptions,
}: {
  index: number;
  line: Rfq["lines"][number];
  taxOptions: SelectOption<string>[];
}) {
  const t = useTranslations("rfq");
  const formatDay = useFormatDay();
  const warehouses = useWarehouses();
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<RfqQuoteValues>();
  const lineErrors = errors.lines?.[index];
  const warehouseChoices: SelectOption<string>[] = [
    { value: "", label: t("useDefault") },
    ...warehouses.options,
  ];
  const tiers = useFieldArray({ control, name: `lines.${index}.priceBreaks` });
  const th = `${detailStyles.th} first:pl-(--row-start)`;
  const td = `${detailStyles.td} first:pl-(--row-start)`;

  return (
    <SplitSection
      title={line.description}
      subtitle={[line.specification, `${line.totalQuantity} ${line.unit ?? ""}`.trim()]
        .filter(Boolean)
        .join(" · ")}
    >
      <Section.Content className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <TextField
          label={t("unitPrice")}
          inputMode="decimal"
          placeholder={t("notOffered")}
          error={lineErrors?.unitPrice?.message}
          {...register(`lines.${index}.unitPrice`)}
        />
        <Controller
          name={`lines.${index}.taxRateId`}
          control={control}
          render={({ field }) => (
            <SelectField
              label={t("taxRate")}
              value={field.value}
              onChange={field.onChange}
              options={taxOptions}
              error={lineErrors?.taxRateId?.message}
            />
          )}
        />
        <TextField
          label={t("moq")}
          inputMode="decimal"
          error={lineErrors?.moq?.message}
          {...register(`lines.${index}.moq`)}
        />
        <TextField
          label={t("lineLeadTime")}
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
                label={t("taxIncluded")}
                checked={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </div>
      </Section.Content>

      <div className="overflow-x-auto border-t border-zinc-200 dark:border-white/10">
        <table className="w-full min-w-[44rem] text-sm">
          <thead className="text-left text-zinc-500 dark:text-zinc-400">
            <tr>
              <th className={th}>{t("requested")}</th>
              <th className={`${th} w-32`}>{t("quantityOffered")}</th>
              <th className={`${th} w-52`}>{t("deliveryWarehouse")}</th>
              <th className={`${th} w-44`}>{t("promisedDate")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
            {line.deliveries.map((requested, j) => (
              <tr key={requested.id} className="align-top">
                <td className={`${td} whitespace-nowrap`}>
                  <span className="tabular-nums">{requested.quantity}</span>
                  <span className="text-zinc-500 dark:text-zinc-400">
                    {" · "}
                    {requested.warehouseId
                      ? (warehouses.byId.get(requested.warehouseId)?.name ?? "…")
                      : "—"}
                    {" · "}
                    {requested.requiredDate ? formatDay(requested.requiredDate) : "—"}
                  </span>
                </td>
                <td className={td}>
                  <TextField
                    label={t("quantityOffered")}
                    compact
                    align="right"
                    inputMode="decimal"
                    error={lineErrors?.deliveries?.[j]?.quantityOffered?.message}
                    {...register(`lines.${index}.deliveries.${j}.quantityOffered`)}
                  />
                </td>
                <td className={td}>
                  <Controller
                    name={`lines.${index}.deliveries.${j}.warehouseId`}
                    control={control}
                    render={({ field }) => (
                      <SelectField
                        label={t("deliveryWarehouse")}
                        compact
                        value={field.value}
                        onChange={field.onChange}
                        options={warehouseChoices}
                      />
                    )}
                  />
                </td>
                <td className={td}>
                  <TextField
                    label={t("promisedDate")}
                    compact
                    type="date"
                    {...register(`lines.${index}.deliveries.${j}.promisedDate`)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="pr-(--gutter) pb-2 pl-(--row-start) text-xs text-zinc-500 dark:text-zinc-400">
          {t("offeredHint")}
        </p>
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
              {t("priceBreaks")}
            </h4>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("priceBreaksHint")}</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => tiers.append({ minQuantity: "", unitPrice: "" })}
          >
            <PlusIcon aria-hidden="true" className="size-4" />
            {t("addTier")}
          </Button>
        </div>
        {tiers.fields.map((tier, j) => (
          <div key={tier.id} className="flex items-start gap-2">
            <div className="w-40">
              <TextField
                label={t("fromQuantity")}
                compact
                align="right"
                inputMode="decimal"
                placeholder={t("fromQuantity")}
                error={lineErrors?.priceBreaks?.[j]?.minQuantity?.message}
                {...register(`lines.${index}.priceBreaks.${j}.minQuantity`)}
              />
            </div>
            <div className="w-44">
              <TextField
                label={t("unitPrice")}
                compact
                align="right"
                inputMode="decimal"
                placeholder={t("unitPrice")}
                error={lineErrors?.priceBreaks?.[j]?.unitPrice?.message}
                {...register(`lines.${index}.priceBreaks.${j}.unitPrice`)}
              />
            </div>
            <button
              type="button"
              aria-label={t("removeTier")}
              onClick={() => tiers.remove(j)}
              className="focus-visible:outline-brand-600 mt-0.5 rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 focus-visible:outline-2 dark:hover:bg-white/10 dark:hover:text-zinc-200"
            >
              <TrashIcon aria-hidden="true" className="size-4" />
            </button>
          </div>
        ))}
      </Section.Content>
    </SplitSection>
  );
}
