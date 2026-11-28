"use client";

import { Menu, MenuButton, MenuItem, MenuItems, MenuSeparator } from "@headlessui/react";
import { ChevronUpDownIcon } from "@heroicons/react/20/solid";
import { ArrowRightStartOnRectangleIcon } from "@heroicons/react/24/outline";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useSignOut } from "@/lib/auth/use-sign-out";
import { initials } from "@/lib/text";
import { accountNav } from "./account-nav";

/** The account pages the dropdown links to; the rest are in the account area's own menu. */
const menuLinks = accountNav.filter((item) => item.href === "/account/preferences");

/** `compact` shows just the avatar (the collapsed sidebar); the menu opens beside it. */
export function AccountMenu({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("shell");
  const { data } = useApiQuery("/v1/auth/me", {}, () => sdk.authentication.getMe());
  const user = data?.user;

  const signOut = useSignOut();

  return (
    <Menu>
      <MenuButton
        aria-label={t("accountMenu")}
        title={compact ? user?.name : undefined}
        className={`flex items-center rounded-xl text-left transition-colors hover:bg-zinc-200/60 ${compact ? "mx-auto w-fit p-1" : "w-full gap-3 px-2 py-1"} data-focus:outline-brand-600 focus:outline-none data-focus:outline-2 data-open:bg-zinc-200/60 dark:hover:bg-white/5 dark:data-open:bg-white/5`}
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-zinc-900 text-xs font-semibold text-white dark:bg-white dark:text-zinc-900">
          {user ? initials(user.name) : ""}
        </span>
        {!compact && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-zinc-900 dark:text-white">
                {user?.name ?? " "}
              </span>
              <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
                {user?.email ?? " "}
              </span>
            </span>
            <ChevronUpDownIcon aria-hidden="true" className="size-5 shrink-0 text-zinc-400" />
          </>
        )}
      </MenuButton>

      <MenuItems
        anchor={compact ? "right end" : "top start"}
        transition
        className="z-50 w-(--button-width) min-w-56 origin-bottom-left rounded-xl bg-white/80 p-1 shadow-lg ring-1 ring-zinc-900/5 backdrop-blur-xl transition duration-100 ease-out [--anchor-gap:6px] focus:outline-none data-closed:scale-95 data-closed:opacity-0 dark:bg-zinc-900/80 dark:ring-white/10"
      >
        {menuLinks.map(({ href, label, icon: Icon }) => (
          <MenuItem key={href}>
            <Link
              href={href}
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-zinc-700 data-focus:bg-zinc-100 dark:text-zinc-300 dark:data-focus:bg-white/5"
            >
              <Icon aria-hidden="true" className="size-5 text-zinc-400" />
              {t(label)}
            </Link>
          </MenuItem>
        ))}
        <MenuSeparator className="my-1 h-px bg-zinc-200 dark:bg-white/10" />
        <MenuItem>
          <button
            type="button"
            onClick={signOut}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-zinc-700 data-focus:bg-zinc-100 dark:text-zinc-300 dark:data-focus:bg-white/5"
          >
            <ArrowRightStartOnRectangleIcon aria-hidden="true" className="size-5 text-zinc-400" />
            {t("signOut")}
          </button>
        </MenuItem>
        <MenuSeparator className="my-1 h-px bg-zinc-200 dark:bg-white/10" />
        <ApiStatus />
      </MenuItems>
    </Menu>
  );
}

/** GET /v1/ref/health, polled once a minute. */
export function ApiStatus() {
  const t = useTranslations("shell");
  const { data, isError } = useApiQuery("/v1/ref/health", {}, () => sdk.platform.getHealth(), {
    refetchInterval: 60_000,
    retry: false,
  });
  if (!data && !isError) return null;

  const up = data?.status === "ok";
  return (
    <span
      role="status"
      className="flex items-center gap-2 px-2.5 py-1.5 text-xs text-zinc-500 dark:text-zinc-400"
    >
      <span
        aria-hidden="true"
        className={clsx("size-2 rounded-full", up ? "bg-accent-500" : "bg-danger-500")}
      />
      {up ? t("apiOperational") : t("apiDown")}
    </span>
  );
}
