"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArchiveBoxIcon,
  BookOpenIcon,
  PencilSquareIcon,
  PlusIcon,
  QueueListIcon,
} from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Can } from "@/components/ui/can";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { ComboboxField } from "@/components/ui/combobox-field";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { tableStyles } from "@/components/ui/data-table";
import { Section } from "@/components/ui/detail";
import {
  EmptyState,
  PageContainer,
  PageHeader,
  QueryError,
  TableSkeleton,
} from "@/components/ui/page";
import { RowMenu } from "@/components/ui/row-menu";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SelectField } from "@/components/ui/select-field";
import { SwitchField } from "@/components/ui/switch-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { archiveAccount, createAccount, updateAccount } from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { type Account, accountLabel, useAccounts } from "@/lib/finance";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { type AccountValues, createAccountSchema } from "@/lib/validations/finance";
import { ActiveBadge } from "./status-badges";

const TYPES: Account["type"][] = ["asset", "liability", "equity", "revenue", "expense"];
type TypeFilter = Account["type"] | "all";

/** Orders accounts as a tree (parents before children, by code) and records each depth. */
function toTree(accounts: Account[]) {
  const ids = new Set(accounts.map((account) => account.id));
  const byParent = new Map<string | null, Account[]>();
  for (const account of accounts) {
    const key = account.parentId && ids.has(account.parentId) ? account.parentId : null;
    byParent.set(key, [...(byParent.get(key) ?? []), account]);
  }
  const byCode = (a: Account, b: Account) =>
    a.code.localeCompare(b.code, undefined, { numeric: true });
  const out: { account: Account; depth: number }[] = [];
  const walk = (parent: string | null, depth: number) => {
    for (const account of (byParent.get(parent) ?? []).sort(byCode)) {
      out.push({ account, depth });
      walk(account.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

/** /v1/accounts: the chart of accounts, grouped by type and indented by parent. */
export function AccountsPage() {
  const t = useTranslations("accounts");
  const tc = useTranslations("common");
  const router = useRouter();
  const list = useAccounts();
  const [type, setType] = useState<TypeFilter>("all");
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<Account | "new" | null>(null);
  const [archiving, setArchiving] = useState<Account | null>(null);

  const visible = list.accounts.filter(
    (account) =>
      (type === "all" || account.type === type) && (showArchived || account.status === "active"),
  );

  const createButton = (
    <Can>
      <Button onClick={() => setEditing("new")}>
        <PlusIcon aria-hidden="true" className="size-5" />
        {t("create")}
      </Button>
    </Can>
  );

  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} actions={createButton} />

      <Section.Wrapper>
        <Section>
          <Section.Content className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <SegmentedControl
              label={t("type")}
              value={type}
              onChange={setType}
              options={[
                { value: "all", label: tc("all") },
                ...TYPES.map((value) => ({ value, label: t(`types.${value}`) })),
              ]}
            />
            <CheckboxField
              checked={showArchived}
              onChange={setShowArchived}
              label={t("showArchived")}
            />
          </Section.Content>
        </Section>

        {list.isPending ? (
          <Section>
            <TableSkeleton rows={6} />
          </Section>
        ) : list.isError ? (
          <Section>
            <QueryError error={list.error} onRetry={() => list.refetch()} />
          </Section>
        ) : list.accounts.length === 0 ? (
          <Section>
            <EmptyState
              icon={BookOpenIcon}
              title={t("empty")}
              description={t("emptyBody")}
              action={createButton}
            />
          </Section>
        ) : (
          TYPES.filter((value) => visible.some((account) => account.type === value)).map(
            (value) => (
              <Section key={value} title={t(`types.${value}`)}>
                <div className="overflow-x-auto">
                  <table className={tableStyles.table}>
                    <thead className={tableStyles.thead}>
                      <tr>
                        <th scope="col" className={clsx(tableStyles.th, "w-28")}>
                          {t("code")}
                        </th>
                        <th scope="col" className={tableStyles.th}>
                          {t("name")}
                        </th>
                        <th scope="col" className={clsx(tableStyles.th, "hidden sm:table-cell")}>
                          {t("normalBalance")}
                        </th>
                        <th scope="col" className={tableStyles.th}>
                          <span className="sr-only">{tc("actions")}</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody className={tableStyles.tbody}>
                      {toTree(visible.filter((account) => account.type === value)).map(
                        ({ account, depth }) => (
                          <tr
                            key={account.id}
                            className={clsx(
                              tableStyles.row,
                              account.status === "archived" && "opacity-60",
                            )}
                          >
                            <td
                              className={clsx(
                                tableStyles.td,
                                "font-mono text-xs text-zinc-600 dark:text-zinc-400",
                              )}
                            >
                              {account.code}
                            </td>
                            <td className={tableStyles.td}>
                              <div
                                className="flex items-center gap-2"
                                style={{ paddingLeft: `${depth * 1.25}rem` }}
                              >
                                <span
                                  className={clsx(
                                    !account.isPostable ? "font-semibold" : "font-medium",
                                    "text-zinc-900 dark:text-white",
                                  )}
                                >
                                  {account.name}
                                </span>
                                {!account.isPostable && <Badge tone="brand">{t("header")}</Badge>}
                                <ActiveBadge status={account.status} />
                              </div>
                              {account.description && (
                                <p
                                  className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400"
                                  style={{ paddingLeft: `${depth * 1.25}rem` }}
                                >
                                  {account.description}
                                </p>
                              )}
                            </td>
                            <td
                              className={clsx(
                                tableStyles.td,
                                "hidden text-zinc-600 sm:table-cell dark:text-zinc-300",
                              )}
                            >
                              {t(account.normalBalance)}
                            </td>
                            <td className={clsx(tableStyles.td, "text-right")}>
                              <RowMenu
                                items={[
                                  {
                                    label: tc("edit"),
                                    icon: PencilSquareIcon,
                                    onClick: () => setEditing(account),
                                  },
                                  {
                                    label: t("viewEntries"),
                                    icon: QueueListIcon,
                                    view: true,
                                    onClick: () =>
                                      router.push(`/accounting/journal?account=${account.id}`),
                                    hidden: !account.isPostable,
                                  },
                                  {
                                    label: tc("archive"),
                                    icon: ArchiveBoxIcon,
                                    tone: "danger",
                                    onClick: () => setArchiving(account),
                                    hidden: account.status === "archived",
                                  },
                                ]}
                              />
                            </td>
                          </tr>
                        ),
                      )}
                    </tbody>
                  </table>
                </div>
              </Section>
            ),
          )
        )}
      </Section.Wrapper>

      {editing && (
        <AccountDialog
          account={editing === "new" ? null : editing}
          accounts={list.accounts}
          onClose={() => setEditing(null)}
        />
      )}
      <ArchiveAccountDialog account={archiving} onClose={() => setArchiving(null)} />
    </PageContainer>
  );
}

function AccountDialog({
  account,
  accounts,
  onClose,
}: {
  account: Account | null;
  accounts: Account[];
  onClose: () => void;
}) {
  const t = useTranslations("accounts");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createAccountSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      code: account?.code ?? "",
      name: account?.name ?? "",
      description: account?.description ?? "",
      type: account?.type ?? "asset",
      parentId: account?.parentId ?? "",
      isPostable: account?.isPostable ?? true,
    } satisfies AccountValues,
  });
  const type = useWatch({ control, name: "type" });

  // Parents are header accounts of the same type (never the account itself).
  const noParent = t("noParent");
  const parentOptions = useMemo(
    () => [
      { value: "", label: noParent },
      ...accounts
        .filter(
          (a) => a.type === type && !a.isPostable && a.status === "active" && a.id !== account?.id,
        )
        .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
        .map((a) => ({ value: a.id, label: accountLabel(a) })),
    ],
    [accounts, type, account?.id, noParent],
  );

  async function onSubmit(values: AccountValues) {
    setFormError(null);
    const result = account
      ? await updateAccount(account.id, {
          // Only what changed: code and type are fixed, and an unchanged field can't trip a rule.
          ...(dirtyFields.name && { name: values.name }),
          ...(dirtyFields.description && { description: values.description || null }),
          ...(dirtyFields.parentId && { parentId: values.parentId || null }),
          ...(dirtyFields.isPostable && { isPostable: values.isPostable }),
        })
      : await createAccount(
          {
            code: values.code,
            name: values.name,
            description: values.description || null,
            type: values.type,
            parentId: values.parentId || null,
            isPostable: values.isPostable,
          },
          idempotencyKey,
        );
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          code: "code",
          name: "name",
          description: "description",
          type: "type",
          parent_id: "parentId",
          is_postable: "isPostable",
        }),
      );
      return;
    }
    await invalidateResource(queryClient, "/v1/accounts");
    toast.success(t(account ? "saved" : "created", { name: result.data.name }));
    onClose();
  }

  return (
    <Dialog
      open
      onClose={isSubmitting ? () => {} : onClose}
      icon={BookOpenIcon}
      title={t(account ? "editTitle" : "createTitle")}
    >
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
        {formError && <Alert>{formError}</Alert>}
        <div className="grid gap-3.5 sm:grid-cols-3">
          <TextField
            label={t("code")}
            autoFocus
            disabled={Boolean(account)}
            error={errors.code?.message}
            {...register("code")}
          />
          <div className="sm:col-span-2">
            <TextField label={t("name")} error={errors.name?.message} {...register("name")} />
          </div>
        </div>
        <TextAreaField
          label={t("description")}
          rows={2}
          error={errors.description?.message}
          {...register("description")}
        />
        <Controller
          name="type"
          control={control}
          render={({ field }) => (
            <SelectField
              label={t("type")}
              hint={account ? t("typeLocked") : undefined}
              disabled={Boolean(account)}
              value={field.value}
              onChange={field.onChange}
              options={TYPES.map((value) => ({ value, label: t(`typeSingle.${value}`) }))}
            />
          )}
        />
        <Controller
          name="parentId"
          control={control}
          render={({ field }) => (
            <ComboboxField
              label={t("parent")}
              hint={t("parentHint")}
              value={field.value}
              onChange={field.onChange}
              options={parentOptions}
              emptyText={tc("noResults")}
            />
          )}
        />
        <Controller
          name="isPostable"
          control={control}
          render={({ field }) => (
            <SwitchField
              label={t("postable")}
              description={t("postableHint")}
              checked={field.value}
              onChange={field.onChange}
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

function ArchiveAccountDialog({
  account,
  onClose,
}: {
  account: Account | null;
  onClose: () => void;
}) {
  const t = useTranslations("accounts");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();

  return (
    <ConfirmDialog
      open={account !== null}
      onClose={onClose}
      title={account ? t("archiveTitle", { name: account.name }) : ""}
      description={t("archiveBody")}
      confirmLabel={t("archiveSubmit")}
      onConfirm={async () => {
        if (!account) return true;
        const result = await archiveAccount(account.id);
        if (!result.ok) {
          toast.error(errorMessage(result));
          return false;
        }
        await invalidateResource(queryClient, "/v1/accounts");
        toast.success(t("archived", { name: account.name }));
        return true;
      }}
    />
  );
}
