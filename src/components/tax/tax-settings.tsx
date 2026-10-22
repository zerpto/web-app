"use client";

import type { TaxSettings } from "@zerpto/sdk";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PageHeader, QueryError, SettingsSection } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { SwitchField } from "@/components/ui/switch-field";
import { TextField } from "@/components/ui/text-field";
import { invalidateResource } from "@/lib/api/invalidate";
import { updateTaxSettings } from "@/lib/api/tax-api";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { taxLabel, useTaxRates } from "@/lib/finance";
import { applyActionError } from "@/lib/forms";
import { usePph23Rates, useTaxSettings } from "@/lib/tax";
import {
  createTaxSettingsSchema,
  taxSettingsToBody,
  taxSettingsToValues,
  type TaxSettingsValues,
} from "@/lib/validations/tax-assets";

/** Settings › Tax: PKP registration, company NPWP and the default PPN / PPh 23 rates. */
export function TaxSettings() {
  const t = useTranslations("taxSettings");
  const query = useTaxSettings();

  return (
    <div className="space-y-8">
      <PageHeader title={t("title")} description={t("description")} />
      {query.isPending ? (
        <div
          aria-busy="true"
          className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
        />
      ) : query.isError ? (
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      ) : (
        <TaxSettingsForm settings={query.data} />
      )}
    </div>
  );
}

function TaxSettingsForm({ settings }: { settings: TaxSettings }) {
  const t = useTranslations("taxSettings");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const { taxRates } = useTaxRates();
  const { rates: pphRates } = usePph23Rates();
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createTaxSettingsSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<TaxSettingsValues>({
    resolver: zodResolver(schema),
    defaultValues: taxSettingsToValues(settings),
  });
  const pkp = useWatch({ control, name: "pkpStatus" });

  const ppnRates = useMemo(
    () => taxRates.filter((rate) => rate.type === "ppn_output" && rate.status === "active"),
    [taxRates],
  );
  const none = { value: "", label: t("noDefault") };

  async function onSubmit(values: TaxSettingsValues) {
    setFormError(null);
    const result = await updateTaxSettings(taxSettingsToBody(values));
    if (!result.ok) {
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          npwp: "npwp",
          pkp_since: "pkpSince",
          pkp_status: "pkpStatus",
          default_ppn_rate_id: "defaultPpnRateId",
          default_pph23_rate_id: "defaultPph23RateId",
        }),
      );
      return;
    }
    await invalidateResource(queryClient, "/v1/tax/settings");
    reset(taxSettingsToValues(result.data));
    toast.success(t("saved"));
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {formError && <Alert>{formError}</Alert>}

      <SettingsSection title={t("registration")} description={t("registrationBody")}>
        <Controller
          name="pkpStatus"
          control={control}
          render={({ field }) => (
            <SwitchField
              label={t("pkp")}
              description={t("pkpBody")}
              checked={field.value}
              onChange={field.onChange}
            />
          )}
        />
        {pkp && (
          <TextField
            label={t("pkpSince")}
            type="date"
            hint={t("pkpSinceHint")}
            error={errors.pkpSince?.message}
            {...register("pkpSince")}
          />
        )}
        <TextField
          label={t("npwp")}
          inputMode="numeric"
          placeholder="00.000.000.0-000.000"
          hint={t("npwpHint")}
          error={errors.npwp?.message}
          {...register("npwp")}
        />
        <p className="text-sm text-zinc-500 dark:text-zinc-400">{t("effective")}</p>
      </SettingsSection>

      <SettingsSection title={t("defaults")} description={t("defaultsBody")}>
        <Controller
          name="defaultPpnRateId"
          control={control}
          render={({ field }) => (
            <SelectField
              label={t("defaultPpn")}
              hint={t("defaultPpnHint")}
              value={field.value}
              onChange={field.onChange}
              options={[
                none,
                ...ppnRates.map((rate) => ({ value: rate.id, label: taxLabel(rate) })),
              ]}
            />
          )}
        />
        <Controller
          name="defaultPph23RateId"
          control={control}
          render={({ field }) => (
            <SelectField
              label={t("defaultPph23")}
              hint={t("defaultPph23Hint")}
              value={field.value}
              onChange={field.onChange}
              options={[
                none,
                ...pphRates.map((rate) => ({ value: rate.id, label: taxLabel(rate) })),
              ]}
            />
          )}
        />
      </SettingsSection>

      <div className="flex justify-end gap-3 border-t border-zinc-200 pt-6 dark:border-white/10">
        <Button
          variant="secondary"
          disabled={!isDirty || isSubmitting}
          onClick={() => reset(taxSettingsToValues(settings))}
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
