"use client";

import type { TaxRate } from "@zerpto/sdk";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArchiveBoxIcon,
  PencilSquareIcon,
  PlusIcon,
  ReceiptPercentIcon,
} from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Can } from "@/components/ui/can";
import { ComboboxField } from "@/components/ui/combobox-field";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { RowMenu } from "@/components/ui/row-menu";
import { SearchField } from "@/components/ui/search-field";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { archiveTaxRate, createTaxRate, updateTaxRate } from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { accountLabel, accountOptions, useAccounts } from "@/lib/finance";
import { ratePercent } from "@/lib/format";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useUrlParam, useUrlSearch } from "@/lib/use-url-state";
import {
  createTaxRateSchema,
  emptyTaxRate,
  taxRateToBody,
  type TaxRateValues,
} from "@/lib/validations/finance";
import { ActiveBadge } from "./status-badges";

const STATUS_FILTERS = ["active", "archived", "all"] as const;
type StatusFilter = (typeof STATUS_FILTERS)[number];

/** /v1/tax-rates: list, search, create, edit, archive. */
export function TaxRatesPage() {
  const t = useTranslations("taxRates");
  const tc = useTranslations("common");
  const tf = useTranslations("finance.statusFilter");
  const { byId: accounts } = useAccounts();
  const [search, setSearch] = useUrlSearch();
  const [status, setStatus] = useUrlParam<StatusFilter>("status", "active", STATUS_FILTERS);
  const q = useDebouncedValue(search.trim());
  const [editing, setEditing] = useState<TaxRate | "new" | null>(null);
  const [archiving, setArchiving] = useState<TaxRate | null>(null);

  const list = useCursorList("/v1/tax-rates", {
    filters: { ...(q && { q }), ...(status !== "all" && { status }) },
  });

  const columns: Column<TaxRate>[] = [
    {
      id: "name",
      header: t("name"),
      cell: (rate) => (
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => setEditing(rate)}
            className="hover:text-brand-700 dark:hover:text-brand-400 flex items-center gap-2 text-left font-medium text-zinc-900 hover:underline dark:text-white"
          >
            {rate.name}
            <ActiveBadge status={rate.status} />
          </button>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{rate.code}</p>
        </div>
      ),
    },
    {
      id: "rate",
      header: t("rate"),
      align: "right",
      cell: (rate) => `${ratePercent(rate.rate).toString()}%`,
    },
    {
      id: "type",
      header: t("type"),
      hideBelow: "md",
      cell: (rate) => <Badge>{t(rate.type)}</Badge>,
    },
    {
      id: "account",
      header: t("account"),
      hideBelow: "lg",
      cell: (rate) => {
        const account = accounts.get(rate.accountId);
        return (
          <span className="text-zinc-600 dark:text-zinc-300">
            {account ? accountLabel(account) : "—"}
          </span>
        );
      },
    },
    {
      id: "actions",
      header: tc("actions"),
      srOnly: true,
      align: "right",
      cell: (rate) => (
        <RowMenu
          items={[
            { label: tc("edit"), icon: PencilSquareIcon, onClick: () => setEditing(rate) },
            {
              label: tc("archive"),
              icon: ArchiveBoxIcon,
              tone: "danger",
              onClick: () => setArchiving(rate),
              hidden: rate.status === "archived",
            },
          ]}
        />
      ),
    },
  ];

  const createButton = (
    <Can>
      <Button onClick={() => setEditing("new")}>
        <PlusIcon aria-hidden="true" className="size-5" />
        {t("create")}
      </Button>
    </Can>
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("description")} actions={createButton} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder={t("searchPlaceholder")}
          label={tc("search")}
        />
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
        rowKey={(rate) => rate.id}
        filtered={Boolean(q) || status !== "active"}
        empty={
          <EmptyState
            icon={ReceiptPercentIcon}
            title={t("empty")}
            description={t("emptyBody")}
            action={createButton}
          />
        }
      />
      {editing && (
        <TaxRateDialog rate={editing === "new" ? null : editing} onClose={() => setEditing(null)} />
      )}
      <ArchiveDialog rate={archiving} onClose={() => setArchiving(null)} />
    </div>
  );
}

function TaxRateDialog({ rate, onClose }: { rate: TaxRate | null; onClose: () => void }) {
  const t = useTranslations("taxRates");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const { accounts } = useAccounts();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createTaxRateSchema(tv), [tv]);
  const accountChoices = useMemo(
    () => accountOptions(accounts, { types: ["liability", "asset", "expense"] }),
    [accounts],
  );
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: rate
      ? {
          code: rate.code,
          name: rate.name,
          rate: ratePercent(rate.rate).toString(),
          type: rate.type,
          accountId: rate.accountId,
        }
      : emptyTaxRate,
  });

  async function onSubmit(values: TaxRateValues) {
    setFormError(null);
    const body = taxRateToBody(values);
    const result = rate
      ? await updateTaxRate(rate.id, body)
      : await createTaxRate(body, idempotencyKey);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          code: "code",
          name: "name",
          rate: "rate",
          account_id: "accountId",
        }),
      );
      return;
    }
    await invalidateResource(queryClient, "/v1/tax-rates");
    toast.success(t(rate ? "saved" : "created", { name: result.data.name }));
    onClose();
  }

  return (
    <Dialog
      open
      onClose={isSubmitting ? () => {} : onClose}
      icon={ReceiptPercentIcon}
      title={t(rate ? "editTitle" : "createTitle")}
    >
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
        {formError && <Alert>{formError}</Alert>}
        <div className="grid gap-3.5 sm:grid-cols-2">
          <TextField
            label={t("code")}
            hint={t("codeHint")}
            autoFocus
            error={errors.code?.message}
            {...register("code")}
          />
          <TextField label={t("name")} error={errors.name?.message} {...register("name")} />
          <TextField
            label={t("rate")}
            hint={t("rateHint")}
            inputMode="decimal"
            error={errors.rate?.message}
            {...register("rate")}
          />
          <Controller
            name="type"
            control={control}
            render={({ field }) => (
              <SelectField
                label={t("type")}
                value={field.value}
                onChange={field.onChange}
                options={[
                  { value: "ppn_output", label: t("ppn_output") },
                  { value: "ppn_input", label: t("ppn_input") },
                  { value: "pph_23", label: t("pph_23") },
                  { value: "other", label: t("other") },
                ]}
              />
            )}
          />
        </div>
        <Controller
          name="accountId"
          control={control}
          render={({ field }) => (
            <ComboboxField
              label={t("account")}
              hint={t("accountHint")}
              value={field.value}
              onChange={field.onChange}
              options={accountChoices}
              emptyText={tc("noResults")}
              error={errors.accountId?.message}
            />
          )}
        />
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

function ArchiveDialog({ rate, onClose }: { rate: TaxRate | null; onClose: () => void }) {
  const t = useTranslations("taxRates");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();

  return (
    <ConfirmDialog
      open={rate !== null}
      onClose={onClose}
      title={rate ? t("archiveTitle", { name: rate.name }) : ""}
      description={t("archiveBody")}
      confirmLabel={t("archiveSubmit")}
      onConfirm={async () => {
        if (!rate) return true;
        const result = await archiveTaxRate(rate.id);
        if (!result.ok) {
          toast.error(errorMessage(result));
          return false;
        }
        await invalidateResource(queryClient, "/v1/tax-rates");
        toast.success(t("archived", { name: rate.name }));
        return true;
      }}
    />
  );
}
