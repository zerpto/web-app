"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LockClosedIcon } from "@heroicons/react/20/solid";
import { useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, PageHeader, QueryError, SettingsSection } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { TimezoneField } from "@/components/ui/timezone-field";
import { updateTenant } from "@/lib/api/platform-api";
import { $api } from "@/lib/api/query";
import type { components } from "@/lib/api/schema";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { applyActionError } from "@/lib/forms";
import { useCurrencyOptions, useMonthOptions } from "@/lib/use-intl-options";
import {
  createWorkspaceSchema,
  normalizeTaxId,
  type WorkspaceValues,
} from "@/lib/validations/platform";

type Tenant = components["schemas"]["Tenant"];
type TenantUpdate = components["schemas"]["TenantUpdate"];

function toFormValues(tenant: Tenant): WorkspaceValues {
  return {
    name: tenant.name,
    legalName: tenant.legal_name ?? "",
    taxId: tenant.tax_id ?? "",
    address: {
      line1: tenant.address?.line1 ?? "",
      line2: tenant.address?.line2 ?? "",
      city: tenant.address?.city ?? "",
      province: tenant.address?.province ?? "",
      postalCode: tenant.address?.postal_code ?? "",
      country: tenant.address?.country ?? "",
    },
    timezone: tenant.timezone,
    fiscalYearStartMonth: tenant.fiscal_year_start_month ?? 1,
  };
}

/** Builds a PATCH body with only the sections the user changed. */
function toUpdate(values: WorkspaceValues, dirty: Partial<Record<keyof WorkspaceValues, unknown>>) {
  const body: TenantUpdate = {};
  if (dirty.name) body.name = values.name;
  if (dirty.legalName) body.legal_name = values.legalName;
  if (dirty.taxId) body.tax_id = normalizeTaxId(values.taxId) || null;
  if (dirty.address) {
    const a = values.address;
    body.address = {
      line1: a.line1,
      line2: a.line2 || null,
      city: a.city,
      province: a.province,
      postal_code: a.postalCode,
      country: a.country.toUpperCase(),
    };
  }
  if (dirty.timezone) body.timezone = values.timezone;
  if (dirty.fiscalYearStartMonth) body.fiscal_year_start_month = values.fiscalYearStartMonth;
  return body;
}

/** GET + PATCH /v1/tenant */
export function WorkspaceSettings() {
  const t = useTranslations("workspaceSettings");
  const { data, isPending, isError, error, refetch } = $api.useQuery("get", "/v1/tenant");

  return (
    <div className="space-y-8">
      <PageHeader title={t("title")} description={t("description")} />
      {isPending ? (
        <FormSkeleton />
      ) : isError ? (
        <Card>
          <QueryError error={error} onRetry={() => refetch()} />
        </Card>
      ) : (
        // Remount when the tenant changes (e.g. after switching workspace).
        <WorkspaceForm key={data.id} tenant={data} />
      )}
    </div>
  );
}

function WorkspaceForm({ tenant }: { tenant: Tenant }) {
  const t = useTranslations("workspaceSettings");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const format = useFormatter();
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const monthOptions = useMonthOptions();
  const currencyOptions = useCurrencyOptions();
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createWorkspaceSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting, isDirty, dirtyFields },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: toFormValues(tenant),
  });

  const currencyLabel =
    currencyOptions.find((option) => option.value === tenant.base_currency)?.label ??
    tenant.base_currency;

  async function onSubmit(values: WorkspaceValues) {
    setFormError(null);
    const result = await updateTenant(toUpdate(values, dirtyFields));

    if (!result.ok) {
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          name: "name",
          legal_name: "legalName",
          tax_id: "taxId",
          timezone: "timezone",
          fiscal_year_start_month: "fiscalYearStartMonth",
        }),
      );
      return;
    }

    reset(toFormValues(result.data));
    queryClient.setQueryData(["get", "/v1/tenant"], result.data);
    // The name also appears in the sidebar switcher.
    await queryClient.invalidateQueries({ queryKey: ["get", "/v1/auth/me"] });
    await queryClient.invalidateQueries({ queryKey: ["get", "/v1/auth/tenants"] });
    toast.success(t("saved"));
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {formError && <Alert>{formError}</Alert>}

      <SettingsSection title={t("general")} description={t("generalBody")}>
        <TextField label={t("name")} error={errors.name?.message} {...register("name")} />
        <TextField
          label={t("legalName")}
          placeholder={t("legalNamePlaceholder")}
          error={errors.legalName?.message}
          {...register("legalName")}
        />
        <TextField
          label={t("taxId")}
          inputMode="numeric"
          placeholder="00.000.000.0-000.000"
          hint={t("taxIdHint")}
          error={errors.taxId?.message}
          {...register("taxId")}
        />
        {tenant.created_at && (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {t("createdOn", { date: format.dateTime(new Date(tenant.created_at), { dateStyle: "long" }) })}
          </p>
        )}
      </SettingsSection>

      <SettingsSection title={t("address")} description={t("addressBody")}>
        <TextField label={t("line1")} autoComplete="address-line1" {...register("address.line1")} />
        <TextField label={t("line2")} autoComplete="address-line2" {...register("address.line2")} />
        <div className="grid gap-3.5 sm:grid-cols-2">
          <TextField label={t("city")} autoComplete="address-level2" {...register("address.city")} />
          <TextField
            label={t("province")}
            autoComplete="address-level1"
            {...register("address.province")}
          />
          <TextField
            label={t("postalCode")}
            autoComplete="postal-code"
            inputMode="numeric"
            {...register("address.postalCode")}
          />
          <TextField
            label={t("country")}
            hint={t("countryHint")}
            autoComplete="country"
            maxLength={2}
            error={errors.address?.country?.message}
            {...register("address.country")}
          />
        </div>
      </SettingsSection>

      <SettingsSection title={t("regional")} description={t("regionalBody")}>
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{t("baseCurrency")}</p>
          <div className="flex items-center gap-2 rounded-lg bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-700 ring-1 ring-zinc-200 ring-inset dark:bg-white/5 dark:text-zinc-300 dark:ring-white/10">
            <LockClosedIcon aria-hidden="true" className="size-4 text-zinc-400" />
            {currencyLabel}
          </div>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">{t("baseCurrencyLocked")}</p>
        </div>
        <Controller
          name="timezone"
          control={control}
          render={({ field }) => (
            <TimezoneField
              label={t("timezone")}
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
            />
          )}
        />
      </SettingsSection>

      <div className="flex justify-end gap-3 border-t border-zinc-200 pt-6 dark:border-white/10">
        <Button
          variant="secondary"
          disabled={!isDirty || isSubmitting}
          onClick={() => reset(toFormValues(tenant))}
        >
          {tc("cancel")}
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
          {isSubmitting ? tc("saving") : tc("save")}
        </Button>
      </div>
    </form>
  );
}

function FormSkeleton() {
  return (
    <div aria-busy="true" className="animate-pulse space-y-8">
      {[0, 1].map((section) => (
        <div key={section} className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-2">
            <div className="h-4 w-24 rounded bg-zinc-200 dark:bg-white/10" />
            <div className="h-3 w-40 rounded bg-zinc-200 dark:bg-white/10" />
          </div>
          <div className="space-y-5 lg:col-span-2">
            {[0, 1, 2].map((field) => (
              <div key={field} className="h-10 rounded-lg bg-zinc-200 dark:bg-white/10" />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
