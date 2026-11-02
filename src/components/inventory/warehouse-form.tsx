"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { AddressFields } from "@/components/address/address-fields";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/detail";
import {
  PageContainer,
  PageFooter,
  PageHeader,
  QueryError,
  SettingsSection,
} from "@/components/ui/page";
import { TextField } from "@/components/ui/text-field";
import { invalidateResource } from "@/lib/api/invalidate";
import { createWarehouse, updateWarehouse } from "@/lib/api/operations-api";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useCrumbs } from "@/lib/breadcrumbs";
import { useBackTarget } from "@/lib/use-back-target";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import {
  createWarehouseSchema,
  emptyWarehouse,
  warehouseToBody,
  warehouseToUpdate,
  warehouseToValues,
  type WarehouseValues,
} from "@/lib/validations/operations";

/** Create (no id) or edit a warehouse on its own page. */
export function WarehouseForm({ warehouseId }: { warehouseId?: string }) {
  const existing = useApiQuery(
    "/v1/inventory/warehouses/{id}",
    { id: warehouseId ?? "" },
    (request) => sdk.warehouses.getWarehouse(request),
    { enabled: Boolean(warehouseId) },
  );

  if (warehouseId && existing.isPending) {
    return (
      <div
        aria-busy="true"
        className="h-80 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (warehouseId && existing.isError) {
    return (
      <PageContainer>
        <Section>
          <QueryError error={existing.error} onRetry={() => existing.refetch()} />
        </Section>
      </PageContainer>
    );
  }
  return (
    <WarehouseFormBody
      warehouseId={warehouseId}
      initial={existing.data ? warehouseToValues(existing.data) : emptyWarehouse}
    />
  );
}

function WarehouseFormBody({
  warehouseId,
  initial,
}: {
  warehouseId?: string;
  initial: WarehouseValues;
}) {
  const t = useTranslations("warehouses");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const c = useCrumbs();
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const back = useBackTarget(
    "/inventory/warehouses",
    warehouseId && `/inventory/warehouses/${encodeURIComponent(warehouseId)}`,
  );
  const [key, setKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createWarehouseSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<WarehouseValues>({ resolver: zodResolver(schema), defaultValues: initial });

  async function onSubmit(values: WarehouseValues) {
    setFormError(null);
    const result = warehouseId
      ? await updateWarehouse(warehouseId, warehouseToUpdate(values, dirtyFields))
      : await createWarehouse(warehouseToBody(values), key);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, { code: "code", name: "name" }),
      );
      return;
    }
    await invalidateResource(queryClient, "/v1/inventory/warehouses");
    toast.success(t(warehouseId ? "saved" : "created", { name: result.data.name }));
    back.go();
  }

  return (
    <PageContainer>
      <form noValidate onSubmit={handleSubmit(onSubmit)}>
        <PageHeader
          title={t(warehouseId ? "editTitle" : "createTitle")}
          crumbs={
            warehouseId
              ? [
                  ...c.nav("/inventory/warehouses"),
                  {
                    label: initial.name,
                    href: `/inventory/warehouses/${encodeURIComponent(warehouseId)}`,
                  },
                  { label: tc("edit") },
                ]
              : [...c.nav("/inventory/warehouses"), { label: tc("new") }]
          }
        />
        {formError && <Alert>{formError}</Alert>}

        <Section.Wrapper>
          <Section>
            <Section.Content>
              <SettingsSection title={t("details")} description={t("detailsBody")}>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <TextField
                    label={t("code")}
                    hint={warehouseId ? t("codeLocked") : t("codeHint")}
                    autoFocus={!warehouseId}
                    disabled={Boolean(warehouseId)}
                    error={errors.code?.message}
                    {...register("code")}
                  />
                  <TextField label={t("name")} error={errors.name?.message} {...register("name")} />
                </div>
              </SettingsSection>
            </Section.Content>
          </Section>

          <Section>
            <Section.Content>
              <SettingsSection title={t("address")} description={t("addressBody")}>
                <Controller
                  name="address"
                  control={control}
                  render={({ field }) => (
                    <AddressFields
                      value={field.value}
                      onChange={field.onChange}
                      errors={{
                        country: errors.address?.country?.message,
                        province: errors.address?.province?.message,
                        district: errors.address?.district?.message,
                        subDistrict: errors.address?.subDistrict?.message,
                        village: errors.address?.village?.message,
                      }}
                    />
                  )}
                />
              </SettingsSection>
            </Section.Content>
          </Section>
        </Section.Wrapper>

        <PageFooter>
          <Button variant="secondary" onClick={back.go} disabled={isSubmitting}>
            {tc("cancel")}
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isSubmitting ? tc("saving") : tc("save")}
          </Button>
        </PageFooter>
      </form>
    </PageContainer>
  );
}
