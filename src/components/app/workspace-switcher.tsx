"use client";

import { Menu, MenuButton, MenuItem, MenuItems, MenuSeparator } from "@headlessui/react";
import { CheckIcon, ChevronUpDownIcon } from "@heroicons/react/20/solid";
import { Cog6ToothIcon, PlusIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Spinner } from "@/components/ui/spinner";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { switchTenant } from "@/lib/auth/auth-api";
import { ONBOARDING_PATH } from "@/lib/auth/constants";
import { useServerMenu } from "./menu-context";

export function WorkspaceAvatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={
        className ??
        "from-brand-500 to-brand-700 grid size-8 shrink-0 place-items-center rounded-lg bg-linear-to-br text-sm font-semibold text-white shadow-sm"
      }
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** The app's own mark: the top-left logo, not tied to any one workspace. */
export function AppLogo({ className }: { className?: string }) {
  return (
    <Image
      src="/logo/zerpto-mark-2048x2048.png"
      alt=""
      width={32}
      height={32}
      className={className ?? "size-8 shrink-0 rounded-lg"}
    />
  );
}

/** The active workspace as the brand mark of signed-in pages: the app logo and its name. */
export function WorkspaceBrand({ className }: { className?: string }) {
  const me = useApiQuery("/v1/auth/me", {}, () => sdk.authentication.getMe());
  const tenant = me.data?.tenant;
  return (
    <span className={`inline-flex min-w-0 items-center gap-2.5 ${className ?? ""}`}>
      <AppLogo />
      <span className="truncate text-base font-semibold tracking-tight text-zinc-900 dark:text-white">
        {tenant?.name ?? " "}
      </span>
    </span>
  );
}

/** GET /v1/iam/tenants + POST /v1/auth/switch-tenant. */
/** `compact` shows just the avatar (the collapsed sidebar); the menu opens beside it. */
export function WorkspaceSwitcher({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("shell");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const me = useApiQuery("/v1/auth/me", {}, () => sdk.authentication.getMe());
  const tenants = useApiQuery("/v1/iam/tenants", {}, () => sdk.tenants.listMyTenants());
  const [switching, setSwitching] = useState<string | null>(null);
  // The settings gear leads to Workspace, or else the first page the settings menu lists. With
  // nothing listed (also while it loads or after it failed) there is no gear.
  const settingsPages = useServerMenu().settings.flatMap((section) => section.items);
  const settingsHome = (
    settingsPages.find((page) => page.href === "/settings/workspace") ?? settingsPages[0]
  )?.href;

  async function select(tenantId: string) {
    setSwitching(tenantId);
    const result = await switchTenant(tenantId);
    setSwitching(null);

    if (!result.ok) {
      // 403 (not an active member, or the workspace is suspended) and 404 (it is gone) say why in
      // the API's own message, not "your role doesn't allow this". The list is out of date then.
      const stale = result.status === 403 || result.status === 404;
      if (stale) void tenants.refetch();
      toast.error(t("switchFailed"), {
        description: stale && result.message ? result.message : errorMessage(result),
      });
      return;
    }
    // Everything cached belongs to the previous tenant: reset and refetch with the new token.
    await queryClient.resetQueries();
    toast.success(t("switched", { name: result.data.name }));
  }

  const tenant = me.data?.tenant;

  return (
    <Menu>
      <MenuButton
        aria-label={t("switchWorkspace")}
        title={compact ? tenant?.name : undefined}
        className={`group flex items-center rounded-xl text-left transition-colors hover:bg-zinc-200/60 ${compact ? "w-fit p-1.5" : "w-full gap-3 px-1.5 py-1"} data-focus:outline-brand-600 focus:outline-none data-focus:outline-2 data-open:bg-zinc-200/60 dark:hover:bg-white/5 dark:data-open:bg-white/5`}
      >
        <AppLogo />
        {!compact && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-zinc-900 dark:text-white">
                {tenant?.name ?? " "}
              </span>
              <span className="block truncate text-xs text-zinc-500 capitalize dark:text-zinc-400">
                {tenant?.roles.join(", ") ?? " "}
              </span>
            </span>
            <ChevronUpDownIcon aria-hidden="true" className="size-5 shrink-0 text-zinc-400" />
          </>
        )}
      </MenuButton>
      <MenuItems
        anchor={compact ? "right start" : "bottom start"}
        transition
        className="z-50 max-h-(--anchor-max-height) w-(--button-width) min-w-64 origin-top-left overflow-y-auto rounded-xl bg-white/80 p-1 shadow-lg ring-1 ring-zinc-900/5 backdrop-blur-xl transition duration-100 ease-out [--anchor-gap:6px] focus:outline-none data-closed:scale-95 data-closed:opacity-0 dark:bg-zinc-900/80 dark:ring-white/10"
      >
        <p className="px-2.5 pt-2 pb-1 text-xs font-medium text-zinc-500 dark:text-zinc-400">
          {t("workspaces")}
        </p>
        {tenants.data?.data.map((membership) => {
          const avatar = (
            <WorkspaceAvatar
              name={membership.tenant.name}
              className="grid size-6 shrink-0 place-items-center rounded-md bg-zinc-100 text-xs font-semibold text-zinc-700 dark:bg-white/10 dark:text-zinc-200"
            />
          );
          const label = (
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-zinc-900 dark:text-white">
                {membership.tenant.name}
              </span>
              <span className="block text-xs text-zinc-500 capitalize">
                {membership.tenant.roles.join(", ")}
              </span>
            </span>
          );

          // The workspace you are in: marked with a check, and a gear that opens its settings.
          if (membership.isActive) {
            return (
              <div
                key={membership.tenant.id}
                className="flex items-center gap-1 rounded-lg py-1 pr-1 pl-2.5"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3 py-1">
                  {avatar}
                  {label}
                  <CheckIcon
                    aria-hidden="true"
                    className="text-brand-600 dark:text-brand-400 size-4 shrink-0"
                  />
                </div>
                {settingsHome && (
                  <MenuItem>
                    <Link
                      href={settingsHome}
                      aria-label={t("workspaceSettings")}
                      title={t("workspaceSettings")}
                      className="grid size-8 shrink-0 place-items-center rounded-lg text-zinc-500 data-focus:bg-zinc-100 data-focus:text-zinc-900 dark:text-zinc-400 dark:data-focus:bg-white/10 dark:data-focus:text-white"
                    >
                      <Cog6ToothIcon aria-hidden="true" className="size-5" />
                    </Link>
                  </MenuItem>
                )}
              </div>
            );
          }

          return (
            <MenuItem key={membership.tenant.id} disabled={switching !== null}>
              <button
                type="button"
                onClick={() => select(membership.tenant.id)}
                className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm data-disabled:cursor-default data-focus:bg-zinc-100 dark:data-focus:bg-white/5"
              >
                {avatar}
                {label}
                {switching === membership.tenant.id && <Spinner className="size-4 text-zinc-400" />}
              </button>
            </MenuItem>
          );
        })}
        <MenuSeparator className="my-1 h-px bg-zinc-200 dark:bg-white/10" />
        <MenuItem>
          <Link
            href={ONBOARDING_PATH}
            className="flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm text-zinc-700 data-focus:bg-zinc-100 dark:text-zinc-300 dark:data-focus:bg-white/5"
          >
            <PlusIcon aria-hidden="true" className="size-5 text-zinc-400" />
            {t("createWorkspace")}
          </Link>
        </MenuItem>
      </MenuItems>
    </Menu>
  );
}
