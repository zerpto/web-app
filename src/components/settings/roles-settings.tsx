"use client";

import { Disclosure, DisclosureButton, DisclosurePanel } from "@headlessui/react";
import { ChevronDownIcon } from "@heroicons/react/20/solid";
import { ShieldCheckIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Card, EmptyState, PageHeader, QueryError, TableSkeleton } from "@/components/ui/page";
import { $api } from "@/lib/api/query";

/** "ar.invoices.post" → grouped under "ar". */
function groupPermissions(permissions: string[]) {
  const groups = new Map<string, string[]>();
  for (const permission of [...permissions].sort()) {
    const group = permission.split(".")[0] ?? permission;
    groups.set(group, [...(groups.get(group) ?? []), permission]);
  }
  return [...groups.entries()];
}

/** GET /v1/roles (read-only). */
export function RolesSettings() {
  const t = useTranslations("roles");
  const { data, isPending, isError, error, refetch } = $api.useQuery("get", "/v1/roles");

  return (
    <div className="space-y-8">
      <PageHeader title={t("title")} description={t("description")} />

      {isPending ? (
        <Card>
          <TableSkeleton rows={3} />
        </Card>
      ) : isError ? (
        <Card>
          <QueryError error={error} onRetry={() => refetch()} />
        </Card>
      ) : data.data.length === 0 ? (
        <Card>
          <EmptyState icon={ShieldCheckIcon} title={t("empty")} />
        </Card>
      ) : (
        <Card className="divide-y divide-zinc-200 dark:divide-white/10">
          {data.data.map((role) => (
            <Disclosure key={role.id}>
              <DisclosureButton className="group flex w-full items-center gap-4 px-6 py-4 text-left focus:outline-none data-focus:bg-zinc-50 dark:data-focus:bg-white/5">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600 ring-1 ring-brand-100 dark:bg-brand-500/10 dark:text-brand-400 dark:ring-brand-500/20">
                  <ShieldCheckIcon aria-hidden="true" className="size-5" />
                </span>
                <span className="flex-1 text-sm font-semibold text-zinc-900 capitalize dark:text-white">
                  {role.name}
                </span>
                <Badge>{t("permissionCount", { count: role.permissions.length })}</Badge>
                <ChevronDownIcon
                  aria-hidden="true"
                  className="size-5 text-zinc-400 transition-transform group-data-open:rotate-180"
                />
              </DisclosureButton>
              <DisclosurePanel className="space-y-4 bg-zinc-50/60 px-6 py-5 dark:bg-white/[0.02]">
                {groupPermissions(role.permissions).map(([group, permissions]) => (
                  <div key={group}>
                    <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                      {group}
                    </p>
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {permissions.map((permission) => (
                        <li
                          key={permission}
                          className="rounded-md bg-white px-2 py-1 font-mono text-xs text-zinc-700 ring-1 ring-zinc-200 dark:bg-white/10 dark:text-zinc-300 dark:ring-white/10"
                        >
                          {permission}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </DisclosurePanel>
            </Disclosure>
          ))}
        </Card>
      )}
    </div>
  );
}
