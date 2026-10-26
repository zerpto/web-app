"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { PlusIcon, TrashIcon } from "@heroicons/react/20/solid";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { useItem } from "@/components/inventory/lookups";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ComboboxField } from "@/components/ui/combobox-field";
import { Section } from "@/components/ui/detail";
import {
  Card,
  PageContainer,
  PageFooter,
  PageHeader,
  QueryError,
  SettingsSection,
} from "@/components/ui/page";
import { RadioCards } from "@/components/ui/radio-cards";
import { SelectField } from "@/components/ui/select-field";
import { SwitchField } from "@/components/ui/switch-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { createItem, updateItem } from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useCrumbs } from "@/lib/breadcrumbs";
import { accountOptions, taxLabel, useAccounts, useBaseCurrency, useTaxRates } from "@/lib/finance";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { useWarehouses } from "@/lib/inventory";
import { useBackTarget } from "@/lib/use-back-target";
import {
  createItemSchema,
  emptyItem,
  itemToBody,
  itemToUpdate,
  itemToValues,
  type ItemValues,
} from "@/lib/validations/finance";

/** Create (no id) or edit an item on its own page. */
export function ItemForm({ itemId }: { itemId?: string }) {
  const existing = useItem(itemId);

  if (itemId && existing.isPending) {
    return (
      <div
        aria-busy="true"
        className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (itemId && existing.isError) {
    return (
      <div className="space-y-6">
        <Card>
          <QueryError error={existing.error} onRetry={() => existing.refetch()} />
        </Card>
      </div>
    );
  }
  return (
    <ItemFormBody
      itemId={itemId}
      initial={existing.data ? itemToValues(existing.data) : emptyItem}
    />
  );
}

function ItemFormBody({ itemId, initial }: { itemId?: string; initial: ItemValues }) {
  const t = useTranslations("items");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const c = useCrumbs();
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const currency = useBaseCurrency();
  const { accounts } = useAccounts();
  const { taxRates } = useTaxRates();
  const { options: warehouseOptions } = useWarehouses();
  const back = useBackTarget(
    "/catalog/items",
    itemId && `/catalog/items/${encodeURIComponent(itemId)}`,
  );
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createItemSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<ItemValues>({ resolver: zodResolver(schema), defaultValues: initial });
  const {
    fields: unitFields,
    append: addUnit,
    remove: removeUnit,
  } = useFieldArray({ control, name: "units" });
  const baseUnit = useWatch({ control, name: "unit" });
  const type = useWatch({ control, name: "type" });
  const isStocked = useWatch({ control, name: "isStocked" });

  const noneLabel = t("noAccount");
  const salesAccounts = useMemo(
    () => [{ value: "", label: noneLabel }, ...accountOptions(accounts, { types: ["revenue"] })],
    [accounts, noneLabel],
  );
  const purchaseAccounts = useMemo(
    () => [
      { value: "", label: noneLabel },
      ...accountOptions(accounts, { types: ["expense", "asset"] }),
    ],
    [accounts, noneLabel],
  );
  const taxOptions = useMemo(
    () => [
      { value: "", label: t("noTax") },
      ...taxRates
        .filter((rate) => rate.status === "active")
        .map((rate) => ({ value: rate.id, label: taxLabel(rate) })),
    ],
    [taxRates, t],
  );

  async function onSubmit(values: ItemValues) {
    setFormError(null);
    const result = itemId
      ? await updateItem(itemId, itemToUpdate(values, dirtyFields, currency))
      : await createItem(itemToBody(values, currency), idempotencyKey);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          sku: "sku",
          name: "name",
          description: "description",
          unit: "unit",
          default_warehouse_id: "defaultWarehouseId",
          tax_rate_id: "taxRateId",
          sales_account_id: "salesAccountId",
          purchase_account_id: "purchaseAccountId",
        }),
      );
      return;
    }
    await invalidateResource(queryClient, "/v1/items");
    toast.success(t(itemId ? "saved" : "created", { name: result.data.name }));
    back.go();
  }

  return (
    <PageContainer>
      <form noValidate onSubmit={handleSubmit(onSubmit)}>
        <PageHeader
          title={t(itemId ? "editTitle" : "createTitle")}
          crumbs={
            itemId
              ? [
                  ...c.nav("/catalog/items"),
                  { label: initial.name, href: `/catalog/items/${encodeURIComponent(itemId)}` },
                  { label: tc("edit") },
                ]
              : [...c.nav("/catalog/items"), { label: tc("new") }]
          }
        />
        {formError && <Alert>{formError}</Alert>}

        <Section.Wrapper className="!space-y-3">
          <Section>
            <Section.Content>
              <SettingsSection title={t("general")} description={t("generalBody")}>
                <Controller
                  name="type"
                  control={control}
                  render={({ field }) => (
                    <RadioCards
                      label={t("type")}
                      value={field.value}
                      onChange={field.onChange}
                      options={[
                        { value: "goods", label: t("goods"), description: t("goodsBody") },
                        { value: "service", label: t("service"), description: t("serviceBody") },
                      ]}
                    />
                  )}
                />
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <TextField
                    label={t("sku")}
                    hint={t("skuHint")}
                    autoFocus
                    error={errors.sku?.message}
                    {...register("sku")}
                  />
                  <TextField label={t("name")} error={errors.name?.message} {...register("name")} />
                </div>
                <TextAreaField
                  label={t("descriptionLabel")}
                  rows={2}
                  {...register("description")}
                />
                <div className="sm:max-w-xs">
                  <TextField
                    label={t("unit")}
                    placeholder={t("unitPlaceholder")}
                    {...register("unit")}
                  />
                </div>
              </SettingsSection>
            </Section.Content>
          </Section>

          <Section>
            <Section.Content>
              <SettingsSection title={t("pricing")} description={t("pricingBody")}>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <TextField
                    label={t("salesPrice")}
                    hint={t("priceIn", { currency })}
                    inputMode="decimal"
                    error={errors.salesPrice?.message}
                    {...register("salesPrice")}
                  />
                  <TextField
                    label={t("purchasePrice")}
                    hint={t("priceIn", { currency })}
                    inputMode="decimal"
                    error={errors.purchasePrice?.message}
                    {...register("purchasePrice")}
                  />
                </div>
              </SettingsSection>
            </Section.Content>
          </Section>

          <Section>
            <Section.Content>
              <SettingsSection
                title={t("units")}
                description={t("unitsBody", { unit: baseUnit || t("unitFallback") })}
              >
                <div className="space-y-3">
                  {unitFields.map((field, index) => (
                    <div
                      key={field.id}
                      className="grid gap-3.5 rounded-xl bg-zinc-50 p-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-start dark:bg-white/5"
                    >
                      <TextField
                        label={t("unitName")}
                        placeholder={t("unitNamePlaceholder")}
                        error={errors.units?.[index]?.unit?.message}
                        {...register(`units.${index}.unit`)}
                      />
                      <TextField
                        label={t("factor")}
                        hint={t("factorHint", { unit: baseUnit || t("unitFallback") })}
                        inputMode="decimal"
                        error={errors.units?.[index]?.factor?.message}
                        {...register(`units.${index}.factor`)}
                      />
                      <TextField
                        label={t("salesPrice")}
                        hint={t("unitPriceHint")}
                        inputMode="decimal"
                        error={errors.units?.[index]?.salesPrice?.message}
                        {...register(`units.${index}.salesPrice`)}
                      />
                      <TextField
                        label={t("purchasePrice")}
                        hint={t("unitPriceHint")}
                        inputMode="decimal"
                        error={errors.units?.[index]?.purchasePrice?.message}
                        {...register(`units.${index}.purchasePrice`)}
                      />
                      <div className="flex justify-end lg:mt-7">
                        <button
                          type="button"
                          aria-label={t("removeUnit")}
                          onClick={() => removeUnit(index)}
                          className="focus-visible:outline-brand-600 rounded-md p-2 text-zinc-500 hover:bg-zinc-200/60 hover:text-red-600 focus-visible:outline-2 dark:hover:bg-white/10"
                        >
                          <TrashIcon aria-hidden="true" className="size-5" />
                        </button>
                      </div>
                    </div>
                  ))}
                  <Button
                    variant="secondary"
                    onClick={() =>
                      addUnit({ unit: "", factor: "", salesPrice: "", purchasePrice: "" })
                    }
                  >
                    <PlusIcon aria-hidden="true" className="size-5" />
                    {t("addUnit")}
                  </Button>
                </div>
              </SettingsSection>
            </Section.Content>
          </Section>

          <Section>
            <Section.Content>
              <SettingsSection title={t("accounting")} description={t("accountingBody")}>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <Controller
                    name="salesAccountId"
                    control={control}
                    render={({ field }) => (
                      <ComboboxField
                        label={t("salesAccount")}
                        hint={t("accountHint")}
                        value={field.value}
                        onChange={field.onChange}
                        options={salesAccounts}
                        emptyText={tc("noResults")}
                      />
                    )}
                  />
                  <Controller
                    name="purchaseAccountId"
                    control={control}
                    render={({ field }) => (
                      <ComboboxField
                        label={t("purchaseAccount")}
                        value={field.value}
                        onChange={field.onChange}
                        options={purchaseAccounts}
                        emptyText={tc("noResults")}
                      />
                    )}
                  />
                  <Controller
                    name="taxRateId"
                    control={control}
                    render={({ field }) => (
                      <SelectField
                        label={t("taxRate")}
                        value={field.value}
                        onChange={field.onChange}
                        options={taxOptions}
                      />
                    )}
                  />
                </div>
              </SettingsSection>
            </Section.Content>
          </Section>

          {type === "goods" && (
            <Section>
              <Section.Content>
                <SettingsSection title={t("inventory")} description={t("inventoryBody")}>
                  <Controller
                    name="isStocked"
                    control={control}
                    render={({ field }) => (
                      <SwitchField
                        label={t("isStocked")}
                        description={t("isStockedBody")}
                        checked={field.value}
                        onChange={field.onChange}
                      />
                    )}
                  />
                  {isStocked && (
                    <div className="sm:max-w-sm">
                      <Controller
                        name="defaultWarehouseId"
                        control={control}
                        render={({ field }) => (
                          <SelectField
                            label={t("defaultWarehouse")}
                            value={field.value}
                            onChange={field.onChange}
                            options={warehouseOptions}
                            placeholder={t("defaultWarehousePlaceholder")}
                            error={errors.defaultWarehouseId?.message}
                          />
                        )}
                      />
                    </div>
                  )}
                </SettingsSection>
              </Section.Content>
            </Section>
          )}
        </Section.Wrapper>

        <PageFooter className="flex-col-reverse sm:flex-row">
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
