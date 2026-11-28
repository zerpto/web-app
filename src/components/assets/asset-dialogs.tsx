"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArchiveBoxXMarkIcon, PencilSquareIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ComboboxField } from "@/components/ui/combobox-field";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { disposeAsset, updateAsset } from "@/lib/api/assets-api";
import { invalidateAccounting } from "@/lib/api/invalidate";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { type Asset, useAssetCategories } from "@/lib/assets";
import { accountOptions, dec, useAccounts } from "@/lib/finance";
import { today, useFormatMoney } from "@/lib/format";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import {
  assetEditToBody,
  type AssetEditValues,
  createAssetEditSchema,
  createDisposeSchema,
  disposeToBody,
  type DisposeValues,
} from "@/lib/validations/tax-assets";

/** Name, category, salvage value, life and location. Cost and acquisition date are fixed. */
export function EditAssetDialog({ asset, onClose }: { asset: Asset; onClose: () => void }) {
  const t = useTranslations("assetDetail");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const categories = useAssetCategories();
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createAssetEditSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AssetEditValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: asset.name,
      categoryId: asset.categoryId,
      salvage:
        asset.salvageValue && new Decimal(asset.salvageValue).gt(0)
          ? new Decimal(asset.salvageValue).toFixed(2)
          : "",
      life: String(asset.usefulLifeMonths),
      location: asset.location ?? "",
    },
  });

  async function onSubmit(values: AssetEditValues) {
    setFormError(null);
    const result = await updateAsset(asset.id, assetEditToBody(values));
    if (!result.ok) {
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          name: "name",
          category_id: "categoryId",
          salvage_value: "salvage",
          useful_life_months: "life",
          location: "location",
        }),
      );
      return;
    }
    await invalidateAccounting(queryClient);
    toast.success(t("saved", { name: result.data.name }));
    onClose();
  }

  return (
    <Dialog
      open
      onClose={isSubmitting ? () => {} : onClose}
      icon={PencilSquareIcon}
      title={t("editTitle")}
      description={t("editBody")}
      size="lg"
    >
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
        {formError && <Alert>{formError}</Alert>}
        <div className="grid gap-3.5 sm:grid-cols-2">
          <TextField
            label={t("name")}
            autoFocus
            error={errors.name?.message}
            {...register("name")}
          />
          <Controller
            name="categoryId"
            control={control}
            render={({ field }) => (
              <SelectField
                label={t("category")}
                value={field.value}
                onChange={field.onChange}
                options={categories.options}
                error={errors.categoryId?.message}
              />
            )}
          />
          <TextField
            label={t("salvage")}
            inputMode="decimal"
            error={errors.salvage?.message}
            {...register("salvage")}
          />
          <TextField
            label={t("life")}
            hint={t("lifeHint")}
            inputMode="numeric"
            error={errors.life?.message}
            {...register("life")}
          />
        </div>
        <TextField label={t("location")} autoComplete="off" {...register("location")} />
        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            {tc("cancel")}
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isSubmitting ? tc("saving") : tc("save")}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

/** Sell or scrap an asset; shows the gain or loss before posting it. */
export function DisposeAssetDialog({ asset, onClose }: { asset: Asset; onClose: () => void }) {
  const t = useTranslations("assetDetail");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const formatMoney = useFormatMoney();
  const { accounts } = useAccounts();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<{ message: string; pending: boolean } | null>(null);
  const schema = useMemo(() => createDisposeSchema(tv), [tv]);
  const accountChoices = useMemo(() => accountOptions(accounts, { types: ["asset"] }), [accounts]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<DisposeValues>({
    resolver: zodResolver(schema),
    defaultValues: { date: today(), type: "sale", proceeds: "", proceedsAccountId: "", notes: "" },
  });
  const [type, proceeds] = useWatch({ control, name: ["type", "proceeds"] });
  const nbv = new Decimal(asset.netBookValue);
  const received = type === "sale" || proceeds ? dec(proceeds) : new Decimal(0);
  const gain = received.minus(nbv);

  async function onSubmit(values: DisposeValues) {
    setFormError(null);
    const result = await disposeAsset(asset.id, disposeToBody(values), idempotencyKey);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      const message = applyActionError(result, errorMessage(result), setError, {
        disposal_date: "date",
        type: "type",
        proceeds: "proceeds",
        proceeds_account_id: "proceedsAccountId",
        notes: "notes",
      });
      if (message) setFormError({ message, pending: result.code === "depreciation_pending" });
      return;
    }
    await invalidateAccounting(queryClient);
    toast.success(t("disposed", { name: asset.name }));
    onClose();
  }

  return (
    <Dialog
      open
      onClose={isSubmitting ? () => {} : onClose}
      icon={ArchiveBoxXMarkIcon}
      tone="danger"
      title={t("disposeTitle", { name: asset.name })}
      description={t("disposeBody")}
      size="lg"
    >
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
        {formError && (
          <Alert>
            {formError.message}
            {formError.pending && (
              <>
                {" "}
                <Link href="/accounting/depreciation" className="font-medium underline">
                  {t("goDepreciation")}
                </Link>
              </>
            )}
          </Alert>
        )}
        <div className="grid gap-3.5 sm:grid-cols-2">
          <TextField
            label={t("disposalDate")}
            type="date"
            error={errors.date?.message}
            {...register("date")}
          />
          <Controller
            name="type"
            control={control}
            render={({ field }) => (
              <SegmentedControl
                label={t("disposalType")}
                value={field.value}
                onChange={(value) => {
                  field.onChange(value);
                  if (value === "scrap") setValue("proceeds", "");
                }}
                options={[
                  { value: "sale", label: t("types.sale") },
                  { value: "scrap", label: t("types.scrap") },
                ]}
              />
            )}
          />
          <TextField
            label={t("proceeds")}
            hint={type === "sale" ? t("proceedsSaleHint") : t("proceedsScrapHint")}
            inputMode="decimal"
            error={errors.proceeds?.message}
            {...register("proceeds")}
          />
          <Controller
            name="proceedsAccountId"
            control={control}
            render={({ field }) => (
              <ComboboxField
                label={t("proceedsAccount")}
                hint={t("proceedsAccountHint")}
                value={field.value}
                onChange={field.onChange}
                options={accountChoices}
                emptyText={tc("noResults")}
                error={errors.proceedsAccountId?.message}
              />
            )}
          />
        </div>
        <TextField label={t("notes")} autoComplete="off" {...register("notes")} />

        <dl className="space-y-1.5 rounded-xl bg-zinc-50 p-4 text-sm ring-1 ring-zinc-200 ring-inset dark:bg-white/5 dark:ring-white/10">
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-600 dark:text-zinc-400">{t("bookValue")}</dt>
            <dd className="font-medium text-zinc-900 tabular-nums dark:text-white">
              {formatMoney(nbv, asset.currency)}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-600 dark:text-zinc-400">{t("proceeds")}</dt>
            <dd className="font-medium text-zinc-900 tabular-nums dark:text-white">
              {formatMoney(received, asset.currency)}
            </dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-zinc-200 pt-1.5 dark:border-white/10">
            <dt className="font-medium text-zinc-900 dark:text-white">
              {gain.isNegative() ? t("loss") : t("gain")}
            </dt>
            <dd
              className={clsx(
                "font-semibold tabular-nums",
                gain.isZero()
                  ? "text-zinc-900 dark:text-white"
                  : gain.isNegative()
                    ? "text-danger-700 dark:text-danger-400"
                    : "text-accent-700 dark:text-accent-400",
              )}
            >
              {formatMoney(gain.abs(), asset.currency)}
            </dd>
          </div>
        </dl>

        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            {tc("cancel")}
          </Button>
          <Button variant="danger" type="submit" loading={isSubmitting}>
            {isSubmitting ? tc("saving") : t("disposeSubmit")}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
