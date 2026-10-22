"use client";

import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { EllipsisHorizontalIcon } from "@heroicons/react/20/solid";
import {
  DocumentDuplicateIcon,
  LockClosedIcon,
  PlusIcon,
  ShieldCheckIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Card, EmptyState, PageHeader, QueryError, TableSkeleton } from "@/components/ui/page";
import { deleteRole } from "@/lib/api/platform-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { type Role, useRoles } from "@/lib/roles";

/** GET /v1/roles: system roles (read-only) and the workspace's custom roles. */
export function RolesSettings() {
  const t = useTranslations("roles");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const { roles, isPending, isError, error, refetch } = useRoles();
  const [deleting, setDeleting] = useState<Role | null>(null);

  const system = roles.filter((role) => role.type === "system");
  const custom = roles.filter((role) => role.type === "custom");

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Link href="/settings/roles/new" className={buttonStyles("primary")}>
            <PlusIcon aria-hidden="true" className="size-5" />
            {t("create")}
          </Link>
        }
      />

      {isPending ? (
        <Card>
          <TableSkeleton rows={3} />
        </Card>
      ) : isError ? (
        <Card>
          <QueryError error={error} onRetry={() => refetch()} />
        </Card>
      ) : roles.length === 0 ? (
        <Card>
          <EmptyState icon={ShieldCheckIcon} title={t("empty")} />
        </Card>
      ) : (
        <>
          <RoleGroup
            title={t("custom")}
            hint={t("customHint")}
            roles={custom}
            empty={t("noCustom")}
            onDelete={setDeleting}
          />
          <RoleGroup
            title={t("system")}
            hint={t("systemHint")}
            roles={system}
            onDelete={setDeleting}
          />
        </>
      )}

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={deleting ? t("deleteTitle", { name: deleting.name }) : ""}
        description={t("deleteBody")}
        confirmLabel={t("delete")}
        onConfirm={async () => {
          if (!deleting) return true;
          const result = await deleteRole(deleting.id);
          if (!result.ok) {
            toast.error(errorMessage(result));
            return false;
          }
          await invalidateResource(queryClient, "/v1/roles");
          toast.success(t("deleted", { name: deleting.name }));
          return true;
        }}
      />
    </div>
  );
}

function RoleGroup({
  title,
  hint,
  roles,
  empty,
  onDelete,
}: {
  title: string;
  hint: string;
  roles: Role[];
  empty?: string;
  onDelete: (role: Role) => void;
}) {
  const t = useTranslations("roles");

  return (
    <section className="space-y-2">
      <div>
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{title}</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">{hint}</p>
      </div>
      <Card className="divide-y divide-zinc-200 dark:divide-white/10">
        {roles.length === 0 && (
          <p className="px-6 py-5 text-sm text-zinc-500 dark:text-zinc-400">{empty}</p>
        )}
        {roles.map((role) => (
          <div key={role.id} className="flex items-center gap-4 px-6 py-3.5">
            <span className="bg-brand-50 text-brand-600 ring-brand-100 dark:bg-brand-500/10 dark:text-brand-400 dark:ring-brand-500/20 grid size-9 shrink-0 place-items-center rounded-lg ring-1">
              {role.type === "system" ? (
                <LockClosedIcon aria-hidden="true" className="size-5" />
              ) : (
                <ShieldCheckIcon aria-hidden="true" className="size-5" />
              )}
            </span>
            <Link
              href={`/settings/roles/${encodeURIComponent(role.id)}`}
              className="focus-visible:outline-brand-600 min-w-0 flex-1 focus-visible:outline-2"
            >
              <span className="block truncate text-sm font-semibold text-zinc-900 capitalize dark:text-white">
                {role.name}
              </span>
              {role.description && (
                <span className="block truncate text-sm text-zinc-500 dark:text-zinc-400">
                  {role.description}
                </span>
              )}
            </Link>
            <div className="hidden items-center gap-2 sm:flex">
              <Badge>{t("permissionCount", { count: role.permissions.length })}</Badge>
              <Badge>{t("userCount", { count: role.userCount ?? 0 })}</Badge>
            </div>
            <Menu>
              <MenuButton
                aria-label={t("actions", { name: role.name })}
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
                  <Link
                    href={`/settings/roles/new?clone=${encodeURIComponent(role.id)}`}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-zinc-700 data-focus:bg-zinc-100 dark:text-zinc-300 dark:data-focus:bg-white/5"
                  >
                    <DocumentDuplicateIcon aria-hidden="true" className="size-4 text-zinc-400" />
                    {t("clone")}
                  </Link>
                </MenuItem>
                {role.type === "custom" && (
                  <MenuItem>
                    <button
                      type="button"
                      onClick={() => onDelete(role)}
                      className="text-brand-700 data-focus:bg-brand-50 dark:text-brand-400 dark:data-focus:bg-brand-500/10 flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm"
                    >
                      <TrashIcon aria-hidden="true" className="size-4" />
                      {t("delete")}
                    </button>
                  </MenuItem>
                )}
              </MenuItems>
            </Menu>
          </div>
        ))}
      </Card>
    </section>
  );
}
