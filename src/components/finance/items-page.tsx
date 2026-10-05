"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArchiveBoxIcon, CubeIcon, PencilSquareIcon, PlusIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ComboboxField } from "@/components/ui/combobox-field";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { RadioCards } from "@/components/ui/radio-cards";
import { RowMenu } from "@/components/ui/row-menu";
import { SearchField } from "@/components/ui/search-field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { archiveItem, createItem, updateItem } from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import type { components } from "@/lib/api/schema";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { accountOptions, taxLabel, useAccounts, useBaseCurrency, useTaxRates } from "@/lib/finance";
import { useFormatMoney } from "@/lib/format";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { createItemSchema, emptyItem, itemToBody, itemToValues, type ItemValues } from "@/lib/validations/finance";
import { ActiveBadge } from "./status-badges";

type Item = components["schemas"]["Item"];
type StatusFilter = "active" | "archived" | "all";

/** /v1/items: list, search, create, edit, archive. */
export function ItemsPage() {
  const t = useTranslations("items");
  const tc = useTranslations("common");
  const tf = useTranslations("finance.statusFilter");
  const formatMoney = useFormatMoney();
  const { byId: taxRates } = useTaxRates();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<StatusFilter>("active");
  const q = useDebouncedValue(search.trim());
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  const [archiving, setArchiving] = useState<Item | null>(null);

  const list = useCursorList("/v1/items", {
    filters: { ...(q && { q }), ...(status !== "all" && { status }) },
  });

  const columns: Column<Item>[] = [
    {
      id: "name",
      header: t("name"),
      cell: (item) => (
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => setEditing(item)}
            className="flex items-center gap-2 text-left font-medium text-zinc-900 hover:text-brand-700 hover:underline dark:text-white dark:hover:text-brand-400"
          >
            {item.name}
            <ActiveBadge status={item.status} />
          </button>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{item.sku}</p>
        </div>
      ),
    },
    {
      id: "type",
      header: t("type"),
      hideBelow: "md",
      cell: (item) => <Badge>{t(item.type)}</Badge>,
    },
    {
      id: "sales",
      header: t("salesPrice"),
      align: "right",
      cell: (item) =>
        item.sales_price ? formatMoney(item.sales_price.amount, item.sales_price.currency) : "—",
    },
    {
      id: "purchase",
      header: t("purchasePrice"),
      align: "right",
      hideBelow: "sm",
      cell: (item) =>
        item.purchase_price ? formatMoney(item.purchase_price.amount, item.purchase_price.currency) : "—",
    },
    {
      id: "tax",
      header: t("taxRate"),
      hideBelow: "lg",
      cell: (item) => {
        const rate = item.tax_rate_id ? taxRates.get(item.tax_rate_id) : undefined;
        return <span className="text-zinc-600 dark:text-zinc-300">{rate?.name ?? "—"}</span>;
      },
    },
    {
      id: "actions",
      header: tc("actions"),
      srOnly: true,
      align: "right",
      cell: (item) => (
        <RowMenu
          items={[
            { label: tc("edit"), icon: PencilSquareIcon, onClick: () => setEditing(item) },
            {
              label: tc("archive"),
              icon: ArchiveBoxIcon,
              tone: "danger",
              onClick: () => setArchiving(item),
              hidden: item.status === "archived",
            },
          ]}
        />
      ),
    },
  ];

  const createButton = (
    <Button onClick={() => setEditing("new")}>
      <PlusIcon aria-hidden="true" className="size-5" />
      {t("create")}
    </Button>
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} actions={createButton} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchField value={search} onChange={setSearch} placeholder={t("searchPlaceholder")} label={tc("search")} />
        <SegmentedControl
          label={tc("status")}
          value={status}
          onChange={setStatus}
          options={[
            { value: "active", label: tf("active") },
            { value: "archived", label: tf("archived") },
            { value: "all", label: tf("all") },
          ]}
        />
      </div>
      <DataTable
        list={list}
        columns={columns}
        rowKey={(item) => item.id}
        filtered={Boolean(q) || status !== "active"}
        empty={<EmptyState icon={CubeIcon} title={t("empty")} description={t("emptyBody")} action={createButton} />}
      />
      {editing && <ItemDialog item={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      <ArchiveItemDialog item={archiving} onClose={() => setArchiving(null)} />
    </div>
  );
}

function ItemDialog({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const t = useTranslations("items");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const currency = useBaseCurrency();
  const { accounts } = useAccounts();
  const { taxRates } = useTaxRates();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createItemSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: item ? itemToValues(item) : emptyItem,
  });

  const noneLabel = t("noAccount");
  const salesAccounts = useMemo(
    () => [{ value: "", label: noneLabel }, ...accountOptions(accounts, { types: ["revenue"] })],
    [accounts, noneLabel],
  );
  const purchaseAccounts = useMemo(
    () => [{ value: "", label: noneLabel }, ...accountOptions(accounts, { types: ["expense", "asset"] })],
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
    const body = itemToBody(values, currency);
    const result = item ? await updateItem(item.id, body) : await createItem(body, idempotencyKey);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          sku: "sku",
          name: "name",
          unit: "unit",
          tax_rate_id: "taxRateId",
          sales_account_id: "salesAccountId",
          purchase_account_id: "purchaseAccountId",
        }),
      );
      return;
    }
    await invalidateResource(queryClient, "/v1/items");
    toast.success(t(item ? "saved" : "created", { name: result.data.name }));
    onClose();
  }

  return (
    <Dialog
      open
      onClose={isSubmitting ? () => {} : onClose}
      size="lg"
      icon={CubeIcon}
      title={t(item ? "editTitle" : "createTitle")}
    >
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {formError && <Alert>{formError}</Alert>}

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

        <div className="grid gap-5 sm:grid-cols-2">
          <TextField label={t("sku")} hint={t("skuHint")} autoFocus error={errors.sku?.message} {...register("sku")} />
          <TextField label={t("name")} error={errors.name?.message} {...register("name")} />
        </div>
        <TextAreaField label={t("descriptionLabel")} rows={2} {...register("description")} />

        <div className="grid gap-5 sm:grid-cols-3">
          <TextField label={t("unit")} placeholder={t("unitPlaceholder")} {...register("unit")} />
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

        <div className="grid gap-5 border-t border-zinc-200 pt-5 sm:grid-cols-2 dark:border-white/10">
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
              <SelectField label={t("taxRate")} value={field.value} onChange={field.onChange} options={taxOptions} />
            )}
          />
        </div>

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

function ArchiveItemDialog({ item, onClose }: { item: Item | null; onClose: () => void }) {
  const t = useTranslations("items");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();

  return (
    <ConfirmDialog
      open={item !== null}
      onClose={onClose}
      title={item ? t("archiveTitle", { name: item.name }) : ""}
      description={t("archiveBody")}
      confirmLabel={t("archiveSubmit")}
      onConfirm={async () => {
        if (!item) return true;
        const result = await archiveItem(item.id);
        if (!result.ok) {
          toast.error(errorMessage(result));
          return false;
        }
        await invalidateResource(queryClient, "/v1/items");
        toast.success(t("archived", { name: item.name }));
        return true;
      }}
    />
  );
}
