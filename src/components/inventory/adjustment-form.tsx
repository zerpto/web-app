"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { PlusIcon, TrashIcon } from "@heroicons/react/20/solid";
import { useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { ItemField } from "@/components/finance/item-field";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { ComboboxField } from "@/components/ui/combobox-field";
import { PageHeader } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { invalidateOperations } from "@/lib/api/invalidate";
import { createStockAdjustment } from "@/lib/api/operations-api";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { accountOptions, useAccounts } from "@/lib/finance";
import { today } from "@/lib/format";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { useWarehouses } from "@/lib/inventory";
import {
  adjustmentToBody,
  type AdjustmentValues,
  createAdjustmentSchema,
} from "@/lib/validations/operations";
import { useStockQuantity } from "./lookups";
import { DetailSection } from "@/components/ui/detail";

/** New stock adjustment: enter what you counted; the difference is computed when it is posted. */
export function AdjustmentForm() {
  const t = useTranslations("adjustments");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const format = useFormatter();
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { options: warehouseOptions } = useWarehouses();
  const { accounts } = useAccounts();
  const [key, setKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createAdjustmentSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AdjustmentValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      warehouseId: "",
      date: today(),
      reason: "",
      adjustmentAccountId: "",
      lines: [{ itemId: "", counted: "" }],
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "lines" });
  const warehouseId = useWatch({ control, name: "warehouseId" });
  const watchedLines = useWatch({ control, name: "lines" });

  const defaultLabel = t("accountDefault");
  const accountChoices = useMemo(
    () => [
      { value: "", label: defaultLabel },
      ...accountOptions(accounts, { types: ["expense", "asset", "equity", "revenue"] }),
    ],
    [accounts, defaultLabel],
  );

  async function onSubmit(values: AdjustmentValues) {
    setFormError(null);
    const result = await createStockAdjustment(adjustmentToBody(values), key);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          warehouse_id: "warehouseId",
          date: "date",
          adjustment_account_id: "adjustmentAccountId",
        }),
      );
      return;
    }
    await invalidateOperations(queryClient);
    toast.success(t("createdToast", { number: result.data.number }));
    router.push("/inventory/adjustments");
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      <BackLink href="/inventory/adjustments">{t("title")}</BackLink>
      <PageHeader title={t("newTitle")} description={t("newDescription")} />
      {formError && <Alert>{formError}</Alert>}

      <DetailSection className="grid gap-3 py-3 pr-(--gutter) pl-(--row-start) sm:grid-cols-2 lg:grid-cols-4">
        <Controller
          name="warehouseId"
          control={control}
          render={({ field }) => (
            <SelectField
              label={t("warehouse")}
              value={field.value}
              onChange={field.onChange}
              options={warehouseOptions}
              placeholder={t("chooseWarehouse")}
              error={errors.warehouseId?.message}
            />
          )}
        />
        <TextField
          label={t("date")}
          type="date"
          error={errors.date?.message}
          {...register("date")}
        />
        <div className="sm:col-span-2">
          <Controller
            name="adjustmentAccountId"
            control={control}
            render={({ field }) => (
              <ComboboxField
                label={t("account")}
                hint={t("accountHint")}
                value={field.value}
                onChange={field.onChange}
                options={accountChoices}
                emptyText={tc("noResults")}
              />
            )}
          />
        </div>
        <div className="sm:col-span-2 lg:col-span-4">
          <TextField
            label={t("reason")}
            placeholder={t("reasonPlaceholder")}
            {...register("reason")}
          />
        </div>
      </DetailSection>

      <DetailSection className="py-3 pr-(--gutter) pl-(--row-start)">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("countSheet")}</h2>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{t("countSheetBody")}</p>
        <div className="mt-4 space-y-3">
          {fields.map((field, index) => (
            <AdjustmentLine
              key={field.id}
              index={index}
              warehouseId={warehouseId}
              itemId={watchedLines?.[index]?.itemId ?? ""}
              counted={watchedLines?.[index]?.counted ?? ""}
              control={control}
              register={register}
              error={errors.lines?.[index]}
              canRemove={fields.length > 1}
              onRemove={() => remove(index)}
              format={format}
            />
          ))}
        </div>
        <div className="mt-4">
          <Button variant="ghost" size="sm" onClick={() => append({ itemId: "", counted: "" })}>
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
      </DetailSection>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("draftHint")}</p>
        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <Button
            variant="secondary"
            onClick={() => router.push("/inventory/adjustments")}
            disabled={isSubmitting}
          >
            {tc("cancel")}
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {t("save")}
          </Button>
        </div>
      </div>
    </form>
  );
}

function AdjustmentLine({
  index,
  warehouseId,
  itemId,
  counted,
  control,
  register,
  error,
  canRemove,
  onRemove,
  format,
}: {
  index: number;
  warehouseId: string;
  itemId: string;
  counted: string;
  control: ReturnType<typeof useForm<AdjustmentValues>>["control"];
  register: ReturnType<typeof useForm<AdjustmentValues>>["register"];
  error:
    | NonNullable<
        ReturnType<typeof useForm<AdjustmentValues>>["formState"]["errors"]["lines"]
      >[number]
    | undefined;
  canRemove: boolean;
  onRemove: () => void;
  format: ReturnType<typeof useFormatter>;
}) {
  const t = useTranslations("adjustments");
  const system = useStockQuantity(itemId || undefined, warehouseId || undefined);
  const countedNumber = Number(counted.replace(",", "."));
  const hasCount = counted.trim() !== "" && Number.isFinite(countedNumber);
  const diff = hasCount && system.quantity !== undefined ? countedNumber - system.quantity : null;

  return (
    <div className="grid grid-cols-2 gap-3 rounded-xl bg-zinc-50 p-4 ring-1 ring-zinc-200 ring-inset md:grid-cols-12 dark:bg-white/[0.03] dark:ring-white/10">
      <div className="col-span-2 md:col-span-5">
        <Controller
          name={`lines.${index}.itemId`}
          control={control}
          render={({ field }) => (
            <ItemField
              compact={false}
              stockedOnly
              label={t("item")}
              value={field.value}
              onChange={field.onChange}
              error={error?.itemId?.message}
            />
          )}
        />
      </div>
      <div className="md:col-span-2">
        <TextField
          label={t("counted")}
          align="right"
          inputMode="decimal"
          error={error?.counted?.message}
          {...register(`lines.${index}.counted`)}
        />
      </div>
      <div className="md:col-span-2">
        <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{t("system")}</p>
        <p className="mt-2.5 text-right text-sm text-zinc-700 tabular-nums dark:text-zinc-300">
          {itemId && warehouseId
            ? system.quantity === undefined
              ? "…"
              : format.number(system.quantity)
            : "—"}
        </p>
      </div>
      <div className="flex items-start justify-between gap-3 md:col-span-3">
        <div>
          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{t("difference")}</p>
          <p
            className={
              "mt-2.5 text-sm font-semibold tabular-nums " +
              (diff === null || diff === 0
                ? "text-zinc-500 dark:text-zinc-400"
                : diff < 0
                  ? "text-danger-700 dark:text-danger-400"
                  : "text-accent-700 dark:text-accent-400")
            }
          >
            {diff === null ? "—" : `${diff > 0 ? "+" : ""}${format.number(diff)}`}
          </p>
        </div>
        <button
          type="button"
          aria-label={t("removeLine")}
          disabled={!canRemove}
          onClick={onRemove}
          className="mt-5 rounded-lg p-2 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-white/10 dark:hover:text-zinc-200"
        >
          <TrashIcon aria-hidden="true" className="size-4" />
        </button>
      </div>
    </div>
  );
}
