"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { Button } from "@/components/ui/button";
import { Card, PageHeader, QueryError, SettingsSection } from "@/components/ui/page";
import { TextField } from "@/components/ui/text-field";
import { invalidateResource } from "@/lib/api/invalidate";
import { createWarehouse, updateWarehouse } from "@/lib/api/operations-api";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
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
  const t = useTranslations("warehouses");
  const existing = useApiQuery("/v1/inventory/warehouses/{id}", { id: warehouseId ?? "" }, (request) => sdk.inventory.getWarehouse(request), { enabled: Boolean(warehouseId) });

  if (warehouseId && existing.isPending) {
    return <div aria-busy="true" className="h-80 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5" />;
  }
  if (warehouseId && existing.isError) {
    return (
      <div className="space-y-6">
        <BackLink href="/inventory/warehouses">{t("title")}</BackLink>
        <Card>
          <QueryError error={existing.error} onRetry={() => existing.refetch()} />
        </Card>
      </div>
    );
  }
  return (
    <WarehouseFormBody
      warehouseId={warehouseId}
      initial={existing.data ? warehouseToValues(existing.data) : emptyWarehouse}
    />
  );
}

function WarehouseFormBody({ warehouseId, initial }: { warehouseId?: string; initial: WarehouseValues }) {
  const t = useTranslations("warehouses");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const [key, setKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createWarehouseSchema(tv), [tv]);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<WarehouseValues>({ resolver: zodResolver(schema), defaultValues: initial });

  async function onSubmit(values: WarehouseValues) {
    setFormError(null);
    const result = warehouseId
      ? await updateWarehouse(warehouseId, warehouseToUpdate(values))
      : await createWarehouse(warehouseToBody(values), key);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setKey(newIdempotencyKey());
      setFormError(applyActionError(result, errorMessage(result), setError, { code: "code", name: "name" }));
      return;
    }
    await invalidateResource(queryClient, "/v1/inventory/warehouses");
    toast.success(t(warehouseId ? "saved" : "created", { name: result.data.name }));
    router.push("/inventory/warehouses");
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <BackLink href="/inventory/warehouses">{t("title")}</BackLink>
      <PageHeader title={t(warehouseId ? "editTitle" : "createTitle")} />
      {formError && <Alert>{formError}</Alert>}

      <div className="space-y-8">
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

        <SettingsSection title={t("address")} description={t("addressBody")}>
          <TextField label={t("line1")} {...register("line1")} />
          <div className="grid gap-3.5 sm:grid-cols-2">
            <TextField label={t("city")} {...register("city")} />
            <TextField label={t("province")} {...register("province")} />
            <TextField label={t("postalCode")} {...register("postalCode")} />
            <TextField label={t("country")} hint={t("countryHint")} maxLength={2} error={errors.country?.message} {...register("country")} />
          </div>
        </SettingsSection>
      </div>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={() => router.push("/inventory/warehouses")} disabled={isSubmitting}>
          {tc("cancel")}
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {isSubmitting ? tc("saving") : tc("save")}
        </Button>
      </div>
    </form>
  );
}
