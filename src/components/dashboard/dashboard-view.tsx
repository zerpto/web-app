"use client";

import { BuildingOffice2Icon, CheckBadgeIcon, KeyIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { Card, QueryError } from "@/components/ui/page";
import { $api } from "@/lib/api/query";

const MAX_PERMISSIONS_SHOWN = 12;

/** GET /v1/auth/me, fetched in the browser. The app shell handles auth and navigation. */
export function DashboardView() {
  const t = useTranslations("dashboard");
  const { data, isPending, isError, error, refetch } = $api.useQuery("get", "/v1/auth/me");

  if (isPending) return <DashboardSkeleton />;
  if (isError) {
    return (
      <Card>
        <QueryError error={error} onRetry={() => refetch()} />
      </Card>
    );
  }

  const { user, tenant, permissions } = data;

  return (
    <div className="space-y-6">
      <div className="motion-safe:animate-fade-up">
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          {t("welcome", { name: user.name.split(" ")[0] })}
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{user.email}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <InfoCard icon={BuildingOffice2Icon} label={t("workspace")} value={tenant.name} />
        <InfoCard icon={CheckBadgeIcon} label={t("role")} value={tenant.role} />
        <InfoCard icon={KeyIcon} label={t("permissions")} value={String(permissions.length)} />
      </div>

      {permissions.length > 0 && (
        <Card className="p-6">
          <h2 className="text-sm font-semibold">{t("yourPermissions")}</h2>
          <ul className="mt-4 flex flex-wrap gap-2">
            {permissions.slice(0, MAX_PERMISSIONS_SHOWN).map((permission) => (
              <li
                key={permission}
                className="rounded-md bg-zinc-100 px-2 py-1 font-mono text-xs text-zinc-700 dark:bg-white/10 dark:text-zinc-300"
              >
                {permission}
              </li>
            ))}
            {permissions.length > MAX_PERMISSIONS_SHOWN && (
              <li className="px-2 py-1 text-xs text-zinc-500">
                {t("more", { count: permissions.length - MAX_PERMISSIONS_SHOWN })}
              </li>
            )}
          </ul>
        </Card>
      )}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div aria-busy="true" className="animate-pulse space-y-6">
      <div className="space-y-2">
        <div className="h-8 w-56 rounded-lg bg-zinc-200 dark:bg-white/10" />
        <div className="h-4 w-40 rounded bg-zinc-200 dark:bg-white/10" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 rounded-2xl bg-zinc-200 dark:bg-white/10" />
        ))}
      </div>
      <div className="h-32 rounded-2xl bg-zinc-200 dark:bg-white/10" />
    </div>
  );
}

function InfoCard({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
  label: string;
  value: string;
}) {
  return (
    <Card className="motion-safe:animate-fade-up p-5">
      <div className="flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
        <Icon aria-hidden="true" className="size-5" />
        {label}
      </div>
      <p className="mt-2 truncate text-lg font-semibold capitalize">{value}</p>
    </Card>
  );
}
