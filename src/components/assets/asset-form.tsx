"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { useBill } from "@/components/finance/lookups";
import { PartyField } from "@/components/finance/party-field";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { ComboboxField } from "@/components/ui/combobox-field";
import { PageHeader } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { createAsset, createAssetFromBill } from "@/lib/api/assets-api";
import { invalidateAccounting } from "@/lib/api/invalidate";
import { useAllRows } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { estimateMonthly, useAssetCategories } from "@/lib/assets";
import { accountLabel, dec, useAccounts, useBaseCurrency } from "@/lib/finance";
import { ratePercent, today, useFormatMoney } from "@/lib/format";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import {
  assetFromBillToBody,
  type AssetFromBillValues,
  assetToBody,
  type AssetValues,
  createAssetFromBillSchema,
  createAssetSchema,
  emptyAsset,
  emptyAssetFromBill,
} from "@/lib/validations/tax-assets";
import { DetailSection } from "@/components/ui/detail";

const LIST = "/accounting/assets";
type Mode = "bill" | "existing";

/** Register an asset: from a posted bill line (the usual case) or an asset the business already owns. */
export function AssetForm({
  initialBill = "",
  initialLine = "",
}: {
  initialBill?: string;
  initialLine?: string;
}) {
  const t = useTranslations("assetForm");
  const [mode, setMode] = useState<Mode>("bill");

  return (
    <div className="space-y-6">
      <BackLink href={LIST}>{t("back")}</BackLink>
      <PageHeader title={t("title")} description={t("description")} />
      <SegmentedControl
        label={t("source")}
        value={mode}
        onChange={setMode}
        options={[
          { value: "bill", label: t("fromBill") },
          { value: "existing", label: t("existing") },
        ]}
      />
      {mode === "bill" ? (
        <FromBillForm initialBill={initialBill} initialLine={initialLine} />
      ) : (
        <ExistingAssetForm />
      )}
    </div>
  );
}

function FormActions({ isSubmitting }: { isSubmitting: boolean }) {
  const tc = useTranslations("common");
  const router = useRouter();
  return (
    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
      <Button variant="secondary" onClick={() => router.push(LIST)} disabled={isSubmitting}>
        {tc("cancel")}
      </Button>
      <Button type="submit" loading={isSubmitting}>
        {isSubmitting ? tc("saving") : tc("save")}
      </Button>
    </div>
  );
}

function FromBillForm({ initialBill, initialLine }: { initialBill: string; initialLine: string }) {
  const t = useTranslations("assetForm");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const formatMoney = useFormatMoney();
  const { byId: accounts } = useAccounts();
  const categories = useAssetCategories();
  const preset = useBill(initialBill || undefined);
  const [pickedVendor, setPickedVendor] = useState<string | null>(null);
  // Opened from a bill: its vendor is preselected until the user picks another.
  const vendor = pickedVendor ?? preset.data?.vendorId ?? "";
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createAssetFromBillSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<AssetFromBillValues>({
    resolver: zodResolver(schema),
    defaultValues: { ...emptyAssetFromBill, apInvoiceId: initialBill, lineId: initialLine },
  });
  const [billId, lineId, categoryId] = useWatch({
    control,
    name: ["apInvoiceId", "lineId", "categoryId"],
  });

  // Bills of the chosen vendor that are posted or paid (drafts and voids cannot supply an asset).
  const bills = useAllRows("/v1/ap/invoices", {
    filters: { vendorId: vendor },
    enabled: Boolean(vendor),
  });
  const billChoices = useMemo(() => {
    const rows = bills.rows.filter((bill) => bill.status !== "draft" && bill.status !== "void");
    if (preset.data && !rows.some((bill) => bill.id === preset.data.id)) rows.unshift(preset.data);
    return rows;
  }, [bills.rows, preset.data]);
  const bill = billChoices.find((candidate) => candidate.id === billId);
  const line = bill?.lines.find((candidate) => candidate.id === lineId);
  const category = categories.byId.get(categoryId);

  // The category whose asset account matches the line is the obvious pick.
  useEffect(() => {
    if (!line || categoryId) return;
    const match = categories.categories.find(
      (c) => c.status === "active" && c.assetAccountId === line.accountId,
    );
    if (match) setValue("categoryId", match.id);
  }, [line, categoryId, categories.categories, setValue]);

  const mismatch = line && category && line.accountId !== category.assetAccountId;

  async function onSubmit(values: AssetFromBillValues) {
    setFormError(null);
    const result = await createAssetFromBill(assetFromBillToBody(values), idempotencyKey);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          ap_invoice_id: "apInvoiceId",
          line_id: "lineId",
          category_id: "categoryId",
          name: "name",
          code: "code",
          salvage_value: "salvage",
          depreciation_start_date: "startDate",
          location: "location",
        }),
      );
      return;
    }
    await invalidateAccounting(queryClient);
    toast.success(t("created", { name: result.data.name }));
    router.push(`${LIST}/${encodeURIComponent(result.data.id)}`);
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      {formError && <Alert>{formError}</Alert>}

      <DetailSection className="space-y-4 py-3 pr-(--gutter) pl-(--row-start)">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("purchase")}</h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{t("purchaseBody")}</p>
        </div>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <PartyField
            kind="ap"
            value={vendor}
            onChange={(id) => {
              setPickedVendor(id);
              setValue("apInvoiceId", "");
              setValue("lineId", "");
            }}
            label={t("vendor")}
          />
          <Controller
            name="apInvoiceId"
            control={control}
            render={({ field }) => (
              <ComboboxField
                label={t("bill")}
                value={field.value}
                onChange={(id) => {
                  field.onChange(id);
                  setValue("lineId", "");
                }}
                options={billChoices.map((candidate) => ({
                  value: candidate.id,
                  label: candidate.number,
                  description: formatMoney(candidate.total, candidate.currency),
                }))}
                emptyText={vendor ? tc("noResults") : t("pickVendor")}
                disabled={!vendor}
                error={errors.apInvoiceId?.message}
              />
            )}
          />
        </div>
        <Controller
          name="lineId"
          control={control}
          render={({ field }) => (
            <SelectField
              label={t("line")}
              hint={t("lineHint")}
              value={field.value}
              onChange={field.onChange}
              disabled={!bill}
              placeholder={bill ? t("linePlaceholder") : t("pickBill")}
              options={(bill?.lines ?? []).map((candidate) => ({
                value: candidate.id,
                label: candidate.description,
                description: `${formatMoney(candidate.lineSubtotal, bill?.currency ?? "IDR")} · ${
                  accounts.get(candidate.accountId)
                    ? accountLabel(accounts.get(candidate.accountId)!)
                    : ""
                }`,
              }))}
              error={errors.lineId?.message}
            />
          )}
        />
        {line && bill && (
          <p className="rounded-lg bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-700 ring-1 ring-zinc-200 ring-inset dark:bg-white/5 dark:text-zinc-300 dark:ring-white/10">
            {t("costFromLine", { amount: formatMoney(line.lineSubtotal, bill.currency) })}
          </p>
        )}
      </DetailSection>

      <DetailSection className="space-y-4 py-3 pr-(--gutter) pl-(--row-start)">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("details")}</h2>
        <Controller
          name="categoryId"
          control={control}
          render={({ field }) => (
            <SelectField
              label={t("category")}
              hint={
                category
                  ? t("categoryHint", {
                      life: category.usefulLifeMonths,
                      method: t(`methods.${category.depreciationMethod}`),
                    })
                  : undefined
              }
              value={field.value}
              onChange={field.onChange}
              placeholder={t("categoryPlaceholder")}
              options={categories.options}
              error={errors.categoryId?.message}
            />
          )}
        />
        {mismatch && (
          <Alert>
            {t("accountMismatch", {
              line: accounts.get(line.accountId)
                ? accountLabel(accounts.get(line.accountId)!)
                : line.accountId,
              category: accounts.get(category.assetAccountId)
                ? accountLabel(accounts.get(category.assetAccountId)!)
                : category.assetAccountId,
            })}
          </Alert>
        )}
        <div className="grid gap-3.5 sm:grid-cols-2">
          <TextField
            label={t("name")}
            placeholder={line?.description}
            hint={t("nameHint")}
            error={errors.name?.message}
            {...register("name")}
          />
          <TextField
            label={t("code")}
            hint={t("codeHint")}
            autoComplete="off"
            error={errors.code?.message}
            {...register("code")}
          />
          <TextField
            label={t("salvage")}
            hint={t("salvageHint")}
            inputMode="decimal"
            error={errors.salvage?.message}
            {...register("salvage")}
          />
          <TextField
            label={t("startDate")}
            type="date"
            hint={t("startDateHint")}
            error={errors.startDate?.message}
            {...register("startDate")}
          />
        </div>
        <TextField label={t("location")} autoComplete="off" {...register("location")} />
      </DetailSection>

      <FormActions isSubmitting={isSubmitting} />
    </form>
  );
}

function ExistingAssetForm() {
  const t = useTranslations("assetForm");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const formatMoney = useFormatMoney();
  const baseCurrency = useBaseCurrency();
  const categories = useAssetCategories();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createAssetSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AssetValues>({
    resolver: zodResolver(schema),
    defaultValues: { ...emptyAsset, acquisitionDate: today() },
  });
  const [categoryId, method, cost, salvage, life, rate] = useWatch({
    control,
    name: ["categoryId", "method", "cost", "salvage", "life", "decliningRate"],
  });
  const category = categories.byId.get(categoryId);
  const effectiveMethod = method || category?.depreciationMethod;
  const monthly =
    category && effectiveMethod
      ? estimateMonthly({
          cost: dec(cost),
          salvage: dec(salvage),
          life: life ? Number(life) : category.usefulLifeMonths,
          method: effectiveMethod,
          rate: rate ? dec(rate) : new Decimal(category.decliningRate ?? 0),
        })
      : null;

  async function onSubmit(values: AssetValues) {
    setFormError(null);
    const result = await createAsset(assetToBody(values), idempotencyKey);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          code: "code",
          name: "name",
          category_id: "categoryId",
          acquisition_date: "acquisitionDate",
          acquisition_cost: "cost",
          salvage_value: "salvage",
          useful_life_months: "life",
          depreciation_method: "method",
          declining_rate: "decliningRate",
          depreciation_start_date: "startDate",
          opening_accumulated_depreciation: "openingAccumulated",
          location: "location",
        }),
      );
      return;
    }
    await invalidateAccounting(queryClient);
    toast.success(t("created", { name: result.data.name }));
    router.push(`${LIST}/${encodeURIComponent(result.data.id)}`);
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      {formError && <Alert>{formError}</Alert>}
      <Alert tone="info">{t("existingNote")}</Alert>

      <DetailSection className="space-y-4 py-3 pr-(--gutter) pl-(--row-start)">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("details")}</h2>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <TextField
            label={t("name")}
            autoFocus
            error={errors.name?.message}
            {...register("name")}
          />
          <TextField
            label={t("code")}
            hint={t("codeHint")}
            autoComplete="off"
            error={errors.code?.message}
            {...register("code")}
          />
          <Controller
            name="categoryId"
            control={control}
            render={({ field }) => (
              <SelectField
                label={t("category")}
                value={field.value}
                onChange={field.onChange}
                placeholder={t("categoryPlaceholder")}
                options={categories.options}
                error={errors.categoryId?.message}
              />
            )}
          />
          <TextField
            label={t("acquisitionDate")}
            type="date"
            max={today()}
            error={errors.acquisitionDate?.message}
            {...register("acquisitionDate")}
          />
          <TextField
            label={t("cost")}
            inputMode="decimal"
            error={errors.cost?.message}
            {...register("cost")}
          />
          <TextField label={t("location")} autoComplete="off" {...register("location")} />
        </div>
      </DetailSection>

      <DetailSection className="space-y-4 py-3 pr-(--gutter) pl-(--row-start)">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
            {t("depreciation")}
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            {category ? t("depreciationBody") : t("depreciationPickCategory")}
          </p>
        </div>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Controller
            name="method"
            control={control}
            render={({ field }) => (
              <SelectField
                label={t("method")}
                value={field.value}
                onChange={field.onChange}
                options={[
                  {
                    value: "",
                    label: category
                      ? t("methodDefault", { method: t(`methods.${category.depreciationMethod}`) })
                      : t("methodDefaultUnknown"),
                  },
                  { value: "straight_line", label: t("methods.straight_line") },
                  { value: "declining_balance", label: t("methods.declining_balance") },
                ]}
              />
            )}
          />
          <TextField
            label={t("life")}
            hint={t("lifeHint")}
            inputMode="numeric"
            placeholder={category ? String(category.usefulLifeMonths) : undefined}
            error={errors.life?.message}
            {...register("life")}
          />
          {method === "declining_balance" && (
            <TextField
              label={t("rate")}
              hint={t("rateHint")}
              inputMode="decimal"
              placeholder={category?.decliningRate ?? "0.25"}
              error={errors.decliningRate?.message}
              {...register("decliningRate")}
            />
          )}
          <TextField
            label={t("salvage")}
            hint={t("salvageHint")}
            inputMode="decimal"
            error={errors.salvage?.message}
            {...register("salvage")}
          />
          <TextField
            label={t("startDate")}
            type="date"
            hint={t("startDateHint")}
            error={errors.startDate?.message}
            {...register("startDate")}
          />
          <TextField
            label={t("opening")}
            hint={t("openingHint")}
            inputMode="decimal"
            error={errors.openingAccumulated?.message}
            {...register("openingAccumulated")}
          />
        </div>
        {monthly && monthly.gt(0) && (
          <p className="rounded-lg bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-700 ring-1 ring-zinc-200 ring-inset dark:bg-white/5 dark:text-zinc-300 dark:ring-white/10">
            {effectiveMethod === "declining_balance"
              ? t("estimateDeclining", {
                  amount: formatMoney(monthly, baseCurrency),
                  rate: ratePercent(rate || category?.decliningRate || "0").toString(),
                })
              : t("estimate", { amount: formatMoney(monthly, baseCurrency) })}
          </p>
        )}
      </DetailSection>

      <FormActions isSubmitting={isSubmitting} />
    </form>
  );
}
