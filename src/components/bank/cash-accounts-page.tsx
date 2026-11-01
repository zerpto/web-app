"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArchiveBoxArrowDownIcon,
  ArchiveBoxIcon,
  BanknotesIcon,
  BuildingLibraryIcon,
  CreditCardIcon,
  PencilSquareIcon,
  PlusIcon,
  QueueListIcon,
} from "@heroicons/react/24/outline";
import type { CashAccount } from "@zerpto/sdk";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ComboboxField } from "@/components/ui/combobox-field";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Section } from "@/components/ui/detail";
import { Card, EmptyState, PageContainer, PageHeader, QueryError } from "@/components/ui/page";
import { RowMenu } from "@/components/ui/row-menu";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { invalidateResource } from "@/lib/api/invalidate";
import { createCashAccount, updateCashAccount } from "@/lib/api/operations-api";
import { useAllRows, useCursorList } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { accountLabel, accountOptions, useAccounts } from "@/lib/finance";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { CASH_ACCOUNT_KINDS, maskAccountNumber } from "@/lib/cash";
import { useFormatMoney } from "@/lib/format";
import { type CashAccountValues, createCashAccountSchema } from "@/lib/validations/operations";

type KindFilter = CashAccount["kind"] | "all";

const KIND_ICON = {
  bank: BuildingLibraryIcon,
  e_wallet: CreditCardIcon,
  cash: BanknotesIcon,
} as const;

/** /v1/cash/accounts: bank accounts, e-wallets and cash, each linked to a ledger account. */
export function CashAccountsPage() {
  const t = useTranslations("bank");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const formatMoney = useFormatMoney();
  const { byId: ledger } = useAccounts();
  const [status, setStatus] = useState<"active" | "archived">("active");
  const [kind, setKind] = useState<KindFilter>("all");
  const [editing, setEditing] = useState<CashAccount | "new" | null>(null);
  const list = useCursorList("/v1/cash/accounts", {
    limit: 50,
    filters: { status, ...(kind !== "all" && { kind }) },
  });
  const progress = useAllRows("/v1/bank/reconciliations", { filters: { status: "in_progress" } });
  const inProgress = useMemo(
    () => new Map(progress.rows.map((row) => [row.cashAccountId, row])),
    [progress.rows],
  );

  async function setArchived(account: CashAccount, archived: boolean) {
    const result = await updateCashAccount(account.id, {
      status: archived ? "archived" : "active",
    });
    if (!result.ok) {
      toast.error(errorMessage(result));
      return;
    }
    await invalidateResource(queryClient, "/v1/cash/accounts");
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

      <Section.Wrapper>
        <Section>
          <Section.Content className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SegmentedControl
              label={t("kind")}
              value={kind}
              onChange={setKind}
              options={[
                { value: "all", label: t("allKinds") },
                ...CASH_ACCOUNT_KINDS.map((value) => ({ value, label: t(`kinds.${value}`) })),
              ]}
            />
            <SegmentedControl
              label={tc("status")}
              value={status}
              onChange={setStatus}
              options={[
                { value: "active", label: t("active") },
                { value: "archived", label: t("archived") },
              ]}
            />
          </Section.Content>
        </Section>

        {list.isPending ? (
          <Section>
            <Section.Content>
              <div
                aria-busy="true"
                className="grid animate-pulse gap-3 sm:grid-cols-2 xl:grid-cols-3"
              >
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-44 rounded-2xl bg-zinc-100 dark:bg-white/5" />
                ))}
              </div>
            </Section.Content>
          </Section>
        ) : list.isError ? (
          <Section>
            <QueryError error={list.error} onRetry={() => list.refetch()} />
          </Section>
        ) : list.rows.length === 0 ? (
          <Section>
            <EmptyState
              icon={BuildingLibraryIcon}
              title={t(status === "active" ? "empty" : "emptyArchived")}
              description={status === "active" ? t("emptyBody") : undefined}
              action={status === "active" ? createButton : undefined}
            />
          </Section>
        ) : (
          <Section>
            <Section.Content className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {list.rows.map((account) => {
                const open = inProgress.get(account.id);
                const gl = ledger.get(account.glAccountId);
                const Icon = KIND_ICON[account.kind];
                return (
                  <Card key={account.id} className="flex flex-col p-6 shadow-xs">
                    <div className="flex items-start justify-between gap-3">
                      <span className="bg-brand-50 text-brand-600 ring-brand-100 dark:bg-brand-500/10 dark:text-brand-400 dark:ring-brand-500/20 grid size-10 place-items-center rounded-xl ring-1">
                        <Icon aria-hidden="true" className="size-5" />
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
                    <div className="mt-4 flex items-center gap-2">
                      <Link
                        href={`/accounting/bank/${encodeURIComponent(account.id)}`}
                        className="hover:text-brand-700 focus-visible:outline-brand-600 dark:hover:text-brand-400 rounded font-semibold text-zinc-900 hover:underline focus-visible:outline-2 dark:text-white"
                      >
                        {account.name}
                      </Link>
                      <Badge>{t(`kinds.${account.kind}`)}</Badge>
                    </div>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                      {account.kind === "bank"
                        ? `${account.bankName} · ${maskAccountNumber(account.accountNumber ?? "")}`
                        : account.currency}
                    </p>
                    <div className="mt-4">
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("balance")}</p>
                      <p
                        className={clsx(
                          "mt-0.5 text-2xl font-semibold tracking-tight tabular-nums",
                          new Decimal(account.balance).isNegative()
                            ? "text-danger-700 dark:text-danger-400"
                            : "text-zinc-900 dark:text-white",
                        )}
                      >
                        {formatMoney(account.balance, account.currency)}
                      </p>
                    </div>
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
                      {account.kind === "bank" ? (
                        open ? (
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
                        )
                      ) : (
                        <span />
                      )}
                      <div className="flex items-center gap-4">
                        <Link
                          href={`/accounting/journal?account=${encodeURIComponent(account.glAccountId)}`}
                          className="hover:text-brand-700 dark:hover:text-brand-400 inline-flex items-center gap-1.5 text-sm font-medium text-zinc-700 hover:underline dark:text-zinc-300"
                        >
                          <QueueListIcon aria-hidden="true" className="size-4" />
                          {t("viewJournal")}
                        </Link>
                        <Link
                          href={`/accounting/bank/${encodeURIComponent(account.id)}`}
                          className="text-sm font-medium text-zinc-700 hover:underline dark:text-zinc-300"
                        >
                          {t("open")}
                        </Link>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </Section.Content>
          </Section>
        )}
      </Section.Wrapper>

      {editing && (
        <CashAccountDialog
          account={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </PageContainer>
  );
}

export function CashAccountDialog({
  account,
  onClose,
}: {
  account: CashAccount | null;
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
  const schema = useMemo(() => createCashAccountSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CashAccountValues>({
    resolver: zodResolver(schema),
    defaultValues: account
      ? {
          kind: account.kind,
          name: account.name,
          bankName: account.bankName ?? "",
          accountNumber: account.accountNumber ?? "",
          glAccountId: account.glAccountId,
        }
      : { kind: "bank", name: "", bankName: "", accountNumber: "", glAccountId: "" },
  });
  const kind = useWatch({ control, name: "kind" });
  const glOptions = useMemo(() => accountOptions(accounts, { types: ["asset"] }), [accounts]);

  async function onSubmit(values: CashAccountValues) {
    setFormError(null);
    const result = account
      ? await updateCashAccount(account.id, {
          name: values.name,
          ...(values.kind === "bank" && {
            bankName: values.bankName,
            accountNumber: values.accountNumber,
          }),
        })
      : await createCashAccount(
          {
            kind: values.kind,
            name: values.name,
            ...(values.kind === "bank" && {
              bankName: values.bankName,
              accountNumber: values.accountNumber,
            }),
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
    await invalidateResource(queryClient, "/v1/cash/accounts");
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
        <Controller
          name="kind"
          control={control}
          render={({ field }) => (
            <SelectField
              label={t("kind")}
              hint={account ? t("kindLocked") : undefined}
              disabled={Boolean(account)}
              value={field.value}
              onChange={field.onChange}
              options={CASH_ACCOUNT_KINDS.map((value) => ({ value, label: t(`kinds.${value}`) }))}
            />
          )}
        />
        <TextField
          label={t("name")}
          hint={t("nameHint")}
          autoFocus
          error={errors.name?.message}
          {...register("name")}
        />
        {kind === "bank" && (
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
        )}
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
