"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArchiveBoxArrowDownIcon,
  ArchiveBoxIcon,
  BuildingLibraryIcon,
  PencilSquareIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ComboboxField } from "@/components/ui/combobox-field";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Card, EmptyState, PageContainer, PageHeader, QueryError } from "@/components/ui/page";
import { RowMenu } from "@/components/ui/row-menu";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextField } from "@/components/ui/text-field";
import { invalidateResource } from "@/lib/api/invalidate";
import { createBankAccount, updateBankAccount } from "@/lib/api/operations-api";
import { useAllRows, useCursorList } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { accountLabel, accountOptions, useAccounts } from "@/lib/finance";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { type BankAccount, maskAccountNumber } from "@/lib/bank";
import { type BankAccountValues, createBankAccountSchema } from "@/lib/validations/operations";

/** /v1/bank/accounts: the bank accounts you reconcile, each linked to a ledger account. */
export function BankAccountsPage() {
  const t = useTranslations("bank");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const { byId: ledger } = useAccounts();
  const [status, setStatus] = useState<"active" | "archived">("active");
  const [editing, setEditing] = useState<BankAccount | "new" | null>(null);
  const list = useCursorList("/v1/bank/accounts", { limit: 50, filters: { status } });
  const progress = useAllRows("/v1/bank/reconciliations", { filters: { status: "in_progress" } });
  const inProgress = useMemo(
    () => new Map(progress.rows.map((row) => [row.bankAccountId, row])),
    [progress.rows],
  );

  async function setArchived(account: BankAccount, archived: boolean) {
    const result = await updateBankAccount(account.id, {
      status: archived ? "archived" : "active",
    });
    if (!result.ok) {
      toast.error(errorMessage(result));
      return;
    }
    await invalidateResource(queryClient, "/v1/bank/accounts");
    toast.success(t(archived ? "archivedToast" : "restoredToast", { name: account.name }));
  }

  const createButton = (
    <Button onClick={() => setEditing("new")}>
      <PlusIcon aria-hidden="true" className="size-5" />
      {t("create")}
    </Button>
  );

  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} actions={createButton} />
      <SegmentedControl
        label={tc("status")}
        value={status}
        onChange={setStatus}
        options={[
          { value: "active", label: t("active") },
          { value: "archived", label: t("archived") },
        ]}
      />

      {list.isPending ? (
        <div aria-busy="true" className="grid animate-pulse gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-zinc-100 dark:bg-white/5" />
          ))}
        </div>
      ) : list.isError ? (
        <Card>
          <QueryError error={list.error} onRetry={() => list.refetch()} />
        </Card>
      ) : list.rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={BuildingLibraryIcon}
            title={t(status === "active" ? "empty" : "emptyArchived")}
            description={status === "active" ? t("emptyBody") : undefined}
            action={status === "active" ? createButton : undefined}
          />
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.rows.map((account) => {
            const open = inProgress.get(account.id);
            const gl = ledger.get(account.glAccountId);
            return (
              <Card key={account.id} className="flex flex-col p-6">
                <div className="flex items-start justify-between gap-3">
                  <span className="bg-brand-50 text-brand-600 ring-brand-100 dark:bg-brand-500/10 dark:text-brand-400 dark:ring-brand-500/20 grid size-10 place-items-center rounded-xl ring-1">
                    <BuildingLibraryIcon aria-hidden="true" className="size-5" />
                  </span>
                  <RowMenu
                    items={[
                      {
                        label: tc("edit"),
                        icon: PencilSquareIcon,
                        onClick: () => setEditing(account),
                      },
                      {
                        label: tc("archive"),
                        icon: ArchiveBoxIcon,
                        tone: "danger",
                        hidden: account.status === "archived",
                        onClick: () => setArchived(account, true),
                      },
                      {
                        label: t("restore"),
                        icon: ArchiveBoxArrowDownIcon,
                        hidden: account.status === "active",
                        onClick: () => setArchived(account, false),
                      },
                    ]}
                  />
                </div>
                <Link
                  href={`/accounting/bank/${encodeURIComponent(account.id)}`}
                  className="hover:text-brand-700 focus-visible:outline-brand-600 dark:hover:text-brand-400 mt-4 rounded font-semibold text-zinc-900 hover:underline focus-visible:outline-2 dark:text-white"
                >
                  {account.name}
                </Link>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  {account.bankName} · {maskAccountNumber(account.accountNumber)}
                </p>
                <dl className="mt-4 flex-1 space-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                  <div className="flex justify-between gap-3">
                    <dt>{t("ledgerAccount")}</dt>
                    <dd className="truncate text-right text-zinc-700 dark:text-zinc-300">
                      {gl ? accountLabel(gl) : "…"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt>{t("currency")}</dt>
                    <dd className="text-zinc-700 dark:text-zinc-300">{account.currency}</dd>
                  </div>
                </dl>
                <div className="mt-5 flex items-center justify-between gap-3 border-t border-zinc-200 pt-4 dark:border-white/10">
                  {open ? (
                    <Link
                      href={`/accounting/bank/${encodeURIComponent(account.id)}/reconcile/${encodeURIComponent(open.id)}`}
                      className="text-brand-700 dark:text-brand-400 inline-flex items-center gap-2 text-sm font-medium hover:underline"
                    >
                      <Badge tone="warning">{t("inProgress")}</Badge>
                      {t("continue")}
                    </Link>
                  ) : (
                    <span className="text-sm text-zinc-500 dark:text-zinc-400">
                      {t("noReconciliation")}
                    </span>
                  )}
                  <Link
                    href={`/accounting/bank/${encodeURIComponent(account.id)}`}
                    className="text-sm font-medium text-zinc-700 hover:underline dark:text-zinc-300"
                  >
                    {t("open")}
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      {editing && (
        <BankAccountDialog
          account={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </PageContainer>
  );
}

export function BankAccountDialog({
  account,
  onClose,
}: {
  account: BankAccount | null;
  onClose: () => void;
}) {
  const t = useTranslations("bank");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const { accounts } = useAccounts();
  const [key, setKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createBankAccountSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<BankAccountValues>({
    resolver: zodResolver(schema),
    defaultValues: account
      ? {
          name: account.name,
          bankName: account.bankName,
          accountNumber: account.accountNumber,
          glAccountId: account.glAccountId,
        }
      : { name: "", bankName: "", accountNumber: "", glAccountId: "" },
  });
  const glOptions = useMemo(() => accountOptions(accounts, { types: ["asset"] }), [accounts]);

  async function onSubmit(values: BankAccountValues) {
    setFormError(null);
    const result = account
      ? await updateBankAccount(account.id, {
          name: values.name,
          bankName: values.bankName,
          accountNumber: values.accountNumber,
        })
      : await createBankAccount(
          {
            name: values.name,
            bankName: values.bankName,
            accountNumber: values.accountNumber,
            glAccountId: values.glAccountId,
          },
          key,
        );
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          name: "name",
          bank_name: "bankName",
          account_number: "accountNumber",
          gl_account_id: "glAccountId",
        }),
      );
      return;
    }
    await invalidateResource(queryClient, "/v1/bank/accounts");
    toast.success(t(account ? "savedToast" : "createdToast", { name: result.data.name }));
    onClose();
  }

  return (
    <Dialog
      open
      onClose={isSubmitting ? () => {} : onClose}
      icon={BuildingLibraryIcon}
      title={t(account ? "editTitle" : "createTitle")}
      description={account ? undefined : t("createBody")}
    >
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
        {formError && <Alert>{formError}</Alert>}
        <TextField
          label={t("name")}
          hint={t("nameHint")}
          autoFocus
          error={errors.name?.message}
          {...register("name")}
        />
        <div className="grid gap-3.5 sm:grid-cols-2">
          <TextField
            label={t("bankName")}
            error={errors.bankName?.message}
            {...register("bankName")}
          />
          <TextField
            label={t("accountNumber")}
            inputMode="numeric"
            error={errors.accountNumber?.message}
            {...register("accountNumber")}
          />
        </div>
        <Controller
          name="glAccountId"
          control={control}
          render={({ field }) => (
            <ComboboxField
              label={t("ledgerAccount")}
              hint={account ? t("ledgerLocked") : t("ledgerHint")}
              value={field.value}
              onChange={field.onChange}
              options={glOptions}
              disabled={Boolean(account)}
              emptyText={tc("noResults")}
              error={errors.glAccountId?.message}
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
