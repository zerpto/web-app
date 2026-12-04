"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { BuildingOffice2Icon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ComboboxField } from "@/components/ui/combobox-field";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { TimezoneField } from "@/components/ui/timezone-field";
import { createTenant } from "@/lib/api/platform-api";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { DEFAULT_REDIRECT } from "@/lib/auth/constants";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { useCurrencyOptions, useMonthOptions } from "@/lib/use-intl-options";
import { createTenantSchema, type TenantValues } from "@/lib/validations/platform";

/** POST /v1/iam/tenants. Legal details (NPWP, address) are left for Settings › Workspace. */
export function OnboardingForm() {
  const t = useTranslations("onboarding");
  const tv = useTranslations("validation");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const router = useRouter();
  const queryClient = useQueryClient();
  const monthOptions = useMonthOptions();
  const currencyOptions = useCurrencyOptions();
  // Same key for retries after a timeout, so a slow network can't create two workspaces.
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createTenantSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      key: "",
      name: "",
      // Nothing preselected: the user chooses, since the currency can't be changed later.
      baseCurrency: "",
      timezone: "",
      fiscalYearStartMonth: 0,
    },
  });

  async function onSubmit(values: TenantValues) {
    setFormError(null);
    const result = await createTenant(values, idempotencyKey);

    if (result.ok) {
      queryClient.clear(); // New tokens are scoped to the new tenant.
      toast.success(t("created", { name: result.data.name }));
      router.replace(DEFAULT_REDIRECT);
      return;
    }

    if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
    setFormError(
      applyActionError(result, errorMessage(result), setError, {
        key: "key",
        name: "name",
        base_currency: "baseCurrency",
        timezone: "timezone",
        fiscal_year_start_month: "fiscalYearStartMonth",
      }),
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="loose:space-y-5 space-y-3.5">
      {formError && <Alert>{formError}</Alert>}

      <TextField
        label={t("name")}
        placeholder={t("namePlaceholder")}
        hint={t("nameHint")}
        icon={BuildingOffice2Icon}
        autoFocus
        error={errors.name?.message}
        {...register("name")}
      />

      <TextField
        label={t("key")}
        placeholder={t("keyPlaceholder")}
        hint={t("keyHint")}
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        error={errors.key?.message}
        {...register("key")}
      />

      <Controller
        name="baseCurrency"
        control={control}
        render={({ field }) => (
          <ComboboxField
            label={t("currency")}
            hint={t("currencyHint")}
            value={field.value}
            onChange={field.onChange}
            options={currencyOptions}
            placeholder={t("currencyPlaceholder")}
            error={errors.baseCurrency?.message}
            emptyText={tc("noResults")}
            maxResults={currencyOptions.length}
          />
        )}
      />

      <Controller
        name="timezone"
        control={control}
        render={({ field }) => (
          <TimezoneField
            label={t("timezone")}
            placeholder={t("timezonePlaceholder")}
            value={field.value}
            onChange={field.onChange}
            error={errors.timezone?.message}
          />
        )}
      />

      <Controller
        name="fiscalYearStartMonth"
        control={control}
        render={({ field }) => (
          <SelectField
            label={t("fiscalYear")}
            value={field.value}
            onChange={field.onChange}
            options={monthOptions}
            placeholder={t("fiscalYearPlaceholder")}
            error={errors.fiscalYearStartMonth?.message}
          />
        )}
      />

      <Button type="submit" loading={isSubmitting} className="w-full">
        {isSubmitting ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
