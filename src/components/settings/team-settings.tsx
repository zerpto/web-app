"use client";

import clsx from "clsx";
import type { User } from "@zerpto/sdk";
import { zodResolver } from "@hookform/resolvers/zod";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { EllipsisHorizontalIcon } from "@heroicons/react/20/solid";
import {
  EnvelopeIcon,
  KeyIcon,
  NoSymbolIcon,
  PencilSquareIcon,
  UserIcon,
  UserPlusIcon,
  UsersIcon,
} from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import Link from "next/link";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { TableFrame, tableStyles } from "@/components/ui/data-table";
import { EmptyState, PageHeader, QueryError, TableSkeleton } from "@/components/ui/page";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { type SelectOption } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { deactivateUser, inviteUser, updateUser } from "@/lib/api/platform-api";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useRoles } from "@/lib/roles";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { initials } from "@/lib/text";
import {
  createEditUserSchema,
  createInviteUserSchema,
  type EditUserValues,
  type InviteUserValues,
} from "@/lib/validations/platform";

const PAGE_SIZE = 25;
const USERS_KEY = ["get", "/v1/users"];

const statusTones = {
  active: "success",
  invited: "brand",
  deactivated: "neutral",
} as const;

const statusLabels = {
  active: "statusActive",
  invited: "statusInvited",
  deactivated: "statusDeactivated",
} as const;

/** GET/POST /v1/users, PATCH/DELETE /v1/users/{id}, GET /v1/roles. */
export function TeamSettings() {
  const t = useTranslations("team");
  const tc = useTranslations("common");
  const format = useFormatter();
  const me = useApiQuery("/v1/auth/me", {}, () => sdk.authentication.getMe());
  const roles = useRoles();
  const users = useCursorList("/v1/users", { limit: PAGE_SIZE });

  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [deactivating, setDeactivating] = useState<User | null>(null);

  const roleOptions: SelectOption<string>[] = useMemo(
    () =>
      roles.roles.map((role) => ({
        value: role.id,
        // Role names come from the API in lowercase, e.g. "accountant".
        label: role.name.charAt(0).toUpperCase() + role.name.slice(1),
      })),
    [roles.roles],
  );
  const roleName = (id: string) => roleOptions.find((role) => role.value === id)?.label ?? id;
  const rows = users.data?.pages.flatMap((page) => page.data) ?? [];

  return (
    <div className="space-y-8">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button onClick={() => setInviting(true)}>
            <UserPlusIcon aria-hidden="true" className="size-5" />
            {t("invite")}
          </Button>
        }
      />

      <TableFrame>
        {users.isPending ? (
          <TableSkeleton />
        ) : users.isError ? (
          <QueryError error={users.error} onRetry={() => users.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState icon={UsersIcon} title={t("empty")} description={t("emptyBody")} />
        ) : (
          <div className="overflow-x-auto">
            <table className={tableStyles.table}>
              <thead className={tableStyles.thead}>
                <tr>
                  <th scope="col" className={tableStyles.th}>
                    {t("member")}
                  </th>
                  <th scope="col" className={tableStyles.th}>
                    {t("role")}
                  </th>
                  <th scope="col" className={clsx(tableStyles.th, "hidden sm:table-cell")}>
                    {t("status")}
                  </th>
                  <th scope="col" className={clsx(tableStyles.th, "hidden md:table-cell")}>
                    {t("joined")}
                  </th>
                  <th scope="col" className={tableStyles.th}>
                    <span className="sr-only">{tc("actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody className={tableStyles.tbody}>
                {rows.map((user) => {
                  const isMe = user.id === me.data?.user.id;
                  return (
                    <tr key={user.id} className={tableStyles.row}>
                      <td className={tableStyles.td}>
                        <div className="flex items-center gap-3">
                          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-zinc-100 text-xs font-semibold text-zinc-700 dark:bg-white/10 dark:text-zinc-200">
                            {initials(user.name)}
                          </span>
                          <div className="min-w-0">
                            <p className="flex items-center gap-2 font-medium text-zinc-900 dark:text-white">
                              <span className="truncate">{user.name}</span>
                              {isMe && <Badge>{tc("you")}</Badge>}
                            </p>
                            <p className="truncate text-zinc-500 dark:text-zinc-400">
                              {user.email}
                            </p>
                            {/* On small screens the status column is hidden; show it here. */}
                            <Badge tone={statusTones[user.status]} className="mt-1 sm:hidden">
                              {t(statusLabels[user.status])}
                            </Badge>
                          </div>
                        </div>
                      </td>
                      <td className={tableStyles.td}>
                        <div className="flex flex-wrap gap-1.5">
                          {user.roleIds.map((id) => (
                            <Badge key={id} className="capitalize">
                              {roleName(id)}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className={clsx(tableStyles.td, "hidden sm:table-cell")}>
                        <Badge tone={statusTones[user.status]}>
                          {t(statusLabels[user.status])}
                        </Badge>
                      </td>
                      <td
                        className={clsx(
                          tableStyles.td,
                          "hidden text-zinc-500 md:table-cell dark:text-zinc-400",
                        )}
                      >
                        {user.createdAt &&
                          format.dateTime(new Date(user.createdAt), { dateStyle: "medium" })}
                      </td>
                      <td className={clsx(tableStyles.td, "text-right")}>
                        {user.status !== "deactivated" && (
                          <RowActions
                            label={tc("actions")}
                            onEdit={() => setEditing(user)}
                            permissionsHref={`/settings/team/${encodeURIComponent(user.id)}/permissions`}
                            onDeactivate={isMe ? undefined : () => setDeactivating(user)}
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {users.hasNextPage && (
          <div className="border-t border-zinc-200 py-2 pr-(--gutter) pl-(--row-start) text-center dark:border-white/10">
            <Button
              variant="ghost"
              size="sm"
              loading={users.isFetchingNextPage}
              onClick={() => users.fetchNextPage()}
            >
              {tc("loadMore")}
            </Button>
          </div>
        )}
      </TableFrame>

      <InviteDialog open={inviting} onClose={() => setInviting(false)} roleOptions={roleOptions} />
      <EditDialog user={editing} onClose={() => setEditing(null)} roleOptions={roleOptions} />
      <DeactivateDialog user={deactivating} onClose={() => setDeactivating(null)} />
    </div>
  );
}

function RowActions({
  label,
  onEdit,
  permissionsHref,
  onDeactivate,
}: {
  label: string;
  onEdit: () => void;
  permissionsHref: string;
  onDeactivate?: () => void;
}) {
  const t = useTranslations("team");

  return (
    <Menu>
      <MenuButton
        aria-label={label}
        className="data-focus:outline-brand-600 rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 focus:outline-none data-focus:outline-2 dark:hover:bg-white/10 dark:hover:text-zinc-200"
      >
        <EllipsisHorizontalIcon aria-hidden="true" className="size-5" />
      </MenuButton>
      <MenuItems
        anchor="bottom end"
        transition
        className="z-50 w-44 origin-top-right rounded-xl bg-white p-1 shadow-lg ring-1 ring-zinc-900/5 transition duration-100 ease-out [--anchor-gap:4px] focus:outline-none data-closed:scale-95 data-closed:opacity-0 dark:bg-zinc-900 dark:ring-white/10"
      >
        <MenuItem>
          <button
            type="button"
            onClick={onEdit}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-zinc-700 data-focus:bg-zinc-100 dark:text-zinc-300 dark:data-focus:bg-white/5"
          >
            <PencilSquareIcon aria-hidden="true" className="size-4 text-zinc-400" />
            {t("edit")}
          </button>
        </MenuItem>
        <MenuItem>
          <Link
            href={permissionsHref}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-zinc-700 data-focus:bg-zinc-100 dark:text-zinc-300 dark:data-focus:bg-white/5"
          >
            <KeyIcon aria-hidden="true" className="size-4 text-zinc-400" />
            {t("permissions")}
          </Link>
        </MenuItem>
        {onDeactivate && (
          <MenuItem>
            <button
              type="button"
              onClick={onDeactivate}
              className="text-brand-700 data-focus:bg-brand-50 dark:text-brand-400 dark:data-focus:bg-brand-500/10 flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm"
            >
              <NoSymbolIcon aria-hidden="true" className="size-4" />
              {t("deactivate")}
            </button>
          </MenuItem>
        )}
      </MenuItems>
    </Menu>
  );
}

function InviteDialog({
  open,
  onClose,
  roleOptions,
}: {
  open: boolean;
  onClose: () => void;
  roleOptions: SelectOption<string>[];
}) {
  const t = useTranslations();
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createInviteUserSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", roleIds: [] as string[] },
  });

  function close() {
    reset();
    setFormError(null);
    onClose();
  }

  async function onSubmit(values: InviteUserValues) {
    setFormError(null);
    const result = await inviteUser(values, idempotencyKey);

    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      const message = errorMessage(result);
      if (result.code === "email_taken") {
        setError("email", { type: "server", message }, { shouldFocus: true });
        return;
      }
      setFormError(
        applyActionError(result, message, setError, {
          name: "name",
          email: "email",
          role_ids: "roleIds",
        }),
      );
      return;
    }

    setIdempotencyKey(newIdempotencyKey()); // Next invitation is a new request.
    await queryClient.invalidateQueries({ queryKey: USERS_KEY });
    toast.success(t("team.invited", { email: values.email }));
    close();
  }

  return (
    <Dialog
      open={open}
      onClose={isSubmitting ? () => {} : close}
      icon={UserPlusIcon}
      title={t("team.inviteTitle")}
      description={t("team.inviteBody")}
    >
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
        {formError && <Alert>{formError}</Alert>}
        <TextField
          label={t("fields.fullName")}
          placeholder={t("fields.fullNamePlaceholder")}
          icon={UserIcon}
          error={errors.name?.message}
          {...register("name")}
        />
        <TextField
          label={t("fields.email")}
          type="email"
          placeholder={t("fields.emailPlaceholder")}
          icon={EnvelopeIcon}
          error={errors.email?.message}
          {...register("email")}
        />
        <Controller
          name="roleIds"
          control={control}
          render={({ field }) => (
            <RoleChecklist
              value={field.value}
              onChange={field.onChange}
              options={roleOptions}
              error={errors.roleIds?.message}
            />
          )}
        />
        <DialogActions>
          <Button variant="secondary" onClick={close} disabled={isSubmitting}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isSubmitting ? t("team.inviteSubmitting") : t("team.inviteSubmit")}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function EditDialog({
  user,
  onClose,
  roleOptions,
}: {
  user: User | null;
  onClose: () => void;
  roleOptions: SelectOption<string>[];
}) {
  const t = useTranslations();

  return (
    <Dialog
      open={user !== null}
      onClose={onClose}
      icon={PencilSquareIcon}
      title={user ? t("team.editTitle", { name: user.name }) : ""}
      description={t("team.editBody")}
    >
      {/* Keyed so the form re-initializes for each user. */}
      {user && <EditForm key={user.id} user={user} onClose={onClose} roleOptions={roleOptions} />}
    </Dialog>
  );
}

function EditForm({
  user,
  onClose,
  roleOptions,
}: {
  user: User;
  onClose: () => void;
  roleOptions: SelectOption<string>[];
}) {
  const t = useTranslations();
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createEditUserSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: user.name, roleIds: user.roleIds },
  });

  async function onSubmit(values: EditUserValues) {
    setFormError(null);
    const result = await updateUser(user.id, values);

    if (!result.ok) {
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          name: "name",
          role_ids: "roleIds",
        }),
      );
      return;
    }

    await queryClient.invalidateQueries({ queryKey: USERS_KEY });
    toast.success(t("team.updated", { name: values.name }));
    onClose();
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
      {formError && <Alert>{formError}</Alert>}
      <TextField
        label={t("fields.fullName")}
        icon={UserIcon}
        error={errors.name?.message}
        {...register("name")}
      />
      <Controller
        name="roleIds"
        control={control}
        render={({ field }) => (
          <RoleChecklist
            value={field.value}
            onChange={field.onChange}
            options={roleOptions}
            error={errors.roleIds?.message}
          />
        )}
      />
      <DialogActions>
        <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
          {isSubmitting ? t("common.saving") : t("common.save")}
        </Button>
      </DialogActions>
    </form>
  );
}

function DeactivateDialog({ user, onClose }: { user: User | null; onClose: () => void }) {
  const t = useTranslations("team");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();

  return (
    <ConfirmDialog
      open={user !== null}
      onClose={onClose}
      title={user ? t("deactivateTitle", { name: user.name }) : ""}
      description={t("deactivateBody")}
      confirmLabel={t("deactivateSubmit")}
      onConfirm={async () => {
        if (!user) return true;
        const result = await deactivateUser(user.id);
        if (!result.ok) {
          toast.error(errorMessage(result));
          return false;
        }
        await queryClient.invalidateQueries({ queryKey: USERS_KEY });
        toast.success(t("deactivated", { name: user.name }));
        return true;
      }}
    />
  );
}

/** Pick one or more roles; a member's permissions are the union of their roles. */
function RoleChecklist({
  value,
  onChange,
  options,
  error,
}: {
  value: string[];
  onChange: (value: string[]) => void;
  options: SelectOption<string>[];
  error?: string;
}) {
  const t = useTranslations("team");
  return (
    <fieldset className="space-y-2">
      <legend className="loose:text-sm text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
        {t("roles")}
      </legend>
      <div className="max-h-48 space-y-2 overflow-y-auto rounded-lg p-3 ring-1 ring-zinc-200 ring-inset dark:ring-white/10">
        {options.map((option) => (
          <CheckboxField
            key={option.value}
            checked={value.includes(option.value)}
            onChange={(on) =>
              onChange(on ? [...value, option.value] : value.filter((id) => id !== option.value))
            }
            label={option.label}
          />
        ))}
      </div>
      <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("rolesHint")}</p>
      {error && (
        <p role="alert" className="text-danger-700 dark:text-danger-400 text-sm">
          {error}
        </p>
      )}
    </fieldset>
  );
}
