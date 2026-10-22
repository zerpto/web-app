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
import { PageHeader } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { invalidateOperations } from "@/lib/api/invalidate";
import { createStockTransfer } from "@/lib/api/operations-api";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { today } from "@/lib/format";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { useWarehouses } from "@/lib/inventory";
import {
  createTransferSchema,
  transferToBody,
  type TransferValues,
} from "@/lib/validations/operations";
import { useStockQuantity } from "./lookups";
import { DetailSection } from "@/components/ui/detail";

/** New stock transfer between two warehouses. */
export function TransferForm() {
  const t = useTranslations("transfers");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const format = useFormatter();
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { options: warehouseOptions } = useWarehouses();
  const [key, setKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createTransferSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TransferValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fromWarehouseId: "",
      toWarehouseId: "",
      date: today(),
      lines: [{ itemId: "", quantity: "" }],
    },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "lines" });
  const from = useWatch({ control, name: "fromWarehouseId" });
  const watchedLines = useWatch({ control, name: "lines" });

  async function onSubmit(values: TransferValues) {
    setFormError(null);
    const result = await createStockTransfer(transferToBody(values), key);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          from_warehouse_id: "fromWarehouseId",
          to_warehouse_id: "toWarehouseId",
          date: "date",
        }),
      );
      return;
    }
    await invalidateOperations(queryClient);
    toast.success(t("createdToast", { number: result.data.number }));
    router.push("/inventory/transfers");
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      <BackLink href="/inventory/transfers">{t("title")}</BackLink>
      <PageHeader title={t("newTitle")} description={t("newDescription")} />
      {formError && <Alert>{formError}</Alert>}

      <DetailSection className="grid gap-3 py-3 pr-(--gutter) pl-(--row-start) sm:grid-cols-3">
        <Controller
          name="fromWarehouseId"
          control={control}
          render={({ field }) => (
            <SelectField
              label={t("from")}
              value={field.value}
              onChange={field.onChange}
              options={warehouseOptions}
              placeholder={t("chooseWarehouse")}
              error={errors.fromWarehouseId?.message}
            />
          )}
        />
        <Controller
          name="toWarehouseId"
          control={control}
          render={({ field }) => (
            <SelectField
              label={t("to")}
              value={field.value}
              onChange={field.onChange}
              options={warehouseOptions}
              placeholder={t("chooseWarehouse")}
              error={errors.toWarehouseId?.message}
            />
          )}
        />
        <TextField
          label={t("date")}
          type="date"
          error={errors.date?.message}
          {...register("date")}
        />
      </DetailSection>

      <DetailSection className="py-3 pr-(--gutter) pl-(--row-start)">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("items")}</h2>
        <div className="mt-4 space-y-3">
          {fields.map((field, index) => (
            <TransferLine
              key={field.id}
              index={index}
              warehouseId={from}
              itemId={watchedLines?.[index]?.itemId ?? ""}
              quantity={watchedLines?.[index]?.quantity ?? ""}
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
          <Button variant="ghost" size="sm" onClick={() => append({ itemId: "", quantity: "" })}>
            <PlusIcon aria-hidden="true" className="size-4" />
            {t("addLine")}
          </Button>
        </div>
        {typeof errors.lines?.message === "string" && (
          <p role="alert" className="text-danger-700 dark:text-danger-400 mt-3 text-sm">
            {errors.lines.message}
          </p>
        )}
      </DetailSection>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("draftHint")}</p>
        <div className="flex flex-col-reverse gap-3 sm:flex-row">
          <Button
            variant="secondary"
            onClick={() => router.push("/inventory/transfers")}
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

function TransferLine({
  index,
  warehouseId,
  itemId,
  quantity,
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
  quantity: string;
  control: ReturnType<typeof useForm<TransferValues>>["control"];
  register: ReturnType<typeof useForm<TransferValues>>["register"];
  error:
    | NonNullable<
        ReturnType<typeof useForm<TransferValues>>["formState"]["errors"]["lines"]
      >[number]
    | undefined;
  canRemove: boolean;
  onRemove: () => void;
  format: ReturnType<typeof useFormatter>;
}) {
  const t = useTranslations("transfers");
  const available = useStockQuantity(itemId || undefined, warehouseId || undefined);
  const wanted = Number(quantity.replace(",", "."));
  const tooMuch =
    available.quantity !== undefined && Number.isFinite(wanted) && wanted > available.quantity;

  return (
    <div className="grid grid-cols-2 gap-3 rounded-xl bg-zinc-50 p-4 ring-1 ring-zinc-200 ring-inset md:grid-cols-12 dark:bg-white/[0.03] dark:ring-white/10">
      <div className="col-span-2 md:col-span-6">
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
      <div className="md:col-span-3">
        <TextField
          label={t("quantity")}
          align="right"
          inputMode="decimal"
          error={error?.quantity?.message}
          hint={
            itemId && warehouseId && available.quantity !== undefined ? (
              <span className={tooMuch ? "text-danger-700 dark:text-danger-400" : undefined}>
                {t("available", { count: format.number(available.quantity) })}
              </span>
            ) : undefined
          }
          {...register(`lines.${index}.quantity`)}
        />
      </div>
      <div className="flex items-start justify-end md:col-span-3">
        <button
          type="button"
          aria-label={t("removeLine")}
          disabled={!canRemove}
          onClick={onRemove}
          className="mt-6 rounded-lg p-2 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 disabled:cursor-not-allowed disabled:opacity-30 dark:hover:bg-white/10 dark:hover:text-zinc-200"
        >
          <TrashIcon aria-hidden="true" className="size-4" />
        </button>
      </div>
    </div>
  );
}
