"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { ComboboxField } from "@/components/ui/combobox-field";
import { PageHeader, QueryError } from "@/components/ui/page";
import { RadioCards } from "@/components/ui/radio-cards";
import { TextField } from "@/components/ui/text-field";
import { createAssetCategory, updateAssetCategory } from "@/lib/api/assets-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { accountOptions, useAccounts } from "@/lib/finance";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import {
  assetCategoryToBody,
  assetCategoryToValues,
  type AssetCategoryValues,
  createAssetCategorySchema,
  emptyAssetCategory,
} from "@/lib/validations/tax-assets";
import { DetailSection } from "@/components/ui/detail";

const LIST = "/catalog/asset-categories";

/** Create (no id) or edit an asset category on its own page. */
export function CategoryForm({ categoryId }: { categoryId?: string }) {
  const t = useTranslations("assetCategories");
  const existing = useApiQuery(
    "/v1/assets/categories/{id}",
    { id: categoryId ?? "" },
    (request) => sdk.assetCategories.getAssetCategory(request),
    { enabled: Boolean(categoryId) },
  );

  if (categoryId && existing.isPending) {
    return (
      <div
        aria-busy="true"
        className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (categoryId && existing.isError) {
    return (
      <div className="space-y-6">
        <BackLink href={LIST}>{t("title")}</BackLink>
        <DetailSection>
          <QueryError error={existing.error} onRetry={() => existing.refetch()} />
        </DetailSection>
      </div>
    );
  }
  return (
    <CategoryFormBody
      categoryId={categoryId}
      initial={existing.data ? assetCategoryToValues(existing.data) : emptyAssetCategory}
    />
  );
}

function CategoryFormBody({
  categoryId,
  initial,
}: {
  categoryId?: string;
  initial: AssetCategoryValues;
}) {
  const t = useTranslations("assetCategories");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { accounts } = useAccounts();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createAssetCategorySchema(tv), [tv]);
  const assetAccounts = useMemo(() => accountOptions(accounts, { types: ["asset"] }), [accounts]);
  const expenseAccounts = useMemo(
    () => accountOptions(accounts, { types: ["expense"] }),
    [accounts],
  );
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<AssetCategoryValues>({ resolver: zodResolver(schema), defaultValues: initial });
  const method = useWatch({ control, name: "method" });

  async function onSubmit(values: AssetCategoryValues) {
    setFormError(null);
    const body = assetCategoryToBody(values);
    const result = categoryId
      ? await updateAssetCategory(categoryId, body)
      : await createAssetCategory(body, idempotencyKey);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          name: "name",
          depreciation_method: "method",
          useful_life_months: "life",
          declining_rate: "decliningRate",
          asset_account_id: "assetAccountId",
          accumulated_depreciation_account_id: "accumulatedAccountId",
          depreciation_expense_account_id: "expenseAccountId",
        }),
      );
      return;
    }
    await invalidateResource(queryClient, "/v1/assets/categories");
    toast.success(t(categoryId ? "saved" : "created", { name: result.data.name }));
    router.push(LIST);
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      <BackLink href={LIST}>{t("title")}</BackLink>
      <PageHeader title={t(categoryId ? "editTitle" : "createTitle")} />
      {formError && <Alert>{formError}</Alert>}
      {categoryId && <Alert tone="info">{t("editNote")}</Alert>}

      <DetailSection className="space-y-4 py-3 pr-(--gutter) pl-(--row-start)">
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("depreciation")}</h2>
        <TextField label={t("name")} autoFocus error={errors.name?.message} {...register("name")} />
        <Controller
          name="method"
          control={control}
          render={({ field }) => (
            <RadioCards
              label={t("method")}
              value={field.value}
              onChange={field.onChange}
              options={[
                {
                  value: "straight_line",
                  label: t("methods.straight_line"),
                  description: t("methodHints.straight_line"),
                },
                {
                  value: "declining_balance",
                  label: t("methods.declining_balance"),
                  description: t("methodHints.declining_balance"),
                },
              ]}
            />
          )}
        />
        <div className="grid gap-3.5 sm:grid-cols-2">
          <TextField
            label={t("life")}
            hint={t("lifeHint")}
            inputMode="numeric"
            error={errors.life?.message}
            {...register("life")}
          />
          {method === "declining_balance" && (
            <TextField
              label={t("rate")}
              hint={t("rateHint")}
              inputMode="decimal"
              placeholder="0.25"
              error={errors.decliningRate?.message}
              {...register("decliningRate")}
            />
          )}
        </div>
      </DetailSection>

      <DetailSection className="space-y-4 py-3 pr-(--gutter) pl-(--row-start)">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("accounts")}</h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{t("accountsBody")}</p>
        </div>
        <Controller
          name="assetAccountId"
          control={control}
          render={({ field }) => (
            <ComboboxField
              label={t("assetAccount")}
              hint={t("assetAccountHint")}
              value={field.value}
              onChange={field.onChange}
              options={assetAccounts}
              emptyText={tc("noResults")}
              error={errors.assetAccountId?.message}
            />
          )}
        />
        <Controller
          name="accumulatedAccountId"
          control={control}
          render={({ field }) => (
            <ComboboxField
              label={t("accumulatedAccount")}
              hint={t("accumulatedAccountHint")}
              value={field.value}
              onChange={field.onChange}
              options={assetAccounts}
              emptyText={tc("noResults")}
              error={errors.accumulatedAccountId?.message}
            />
          )}
        />
        <Controller
          name="expenseAccountId"
          control={control}
          render={({ field }) => (
            <ComboboxField
              label={t("expenseAccount")}
              hint={t("expenseAccountHint")}
              value={field.value}
              onChange={field.onChange}
              options={expenseAccounts}
              emptyText={tc("noResults")}
              error={errors.expenseAccountId?.message}
            />
          )}
        />
      </DetailSection>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={() => router.push(LIST)} disabled={isSubmitting}>
          {tc("cancel")}
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {isSubmitting ? tc("saving") : tc("save")}
        </Button>
      </div>
    </form>
  );
}
