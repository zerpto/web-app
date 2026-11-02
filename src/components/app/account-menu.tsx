"use client";

import { Menu, MenuButton, MenuItem, MenuItems, MenuSeparator } from "@headlessui/react";
import { ChevronUpDownIcon } from "@heroicons/react/20/solid";
import {
  ArrowRightStartOnRectangleIcon,
  ComputerDesktopIcon,
  MoonIcon,
  ShieldCheckIcon,
  SunIcon,
} from "@heroicons/react/24/outline";
import clsx from "clsx";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import Link from "next/link";
import { useSetLocale } from "@/components/locale-switcher";
import { localeNames, locales } from "@/i18n/config";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useSignOut } from "@/lib/auth/use-sign-out";
import { initials } from "@/lib/text";

const themeOptions = [
  { value: "light", icon: SunIcon },
  { value: "dark", icon: MoonIcon },
  { value: "system", icon: ComputerDesktopIcon },
] as const;

/** Segmented control that sits inside a menu: choosing keeps the menu open. */
function Segmented({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="px-2.5 py-1.5">
      <p className="mb-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">{label}</p>
      <div
        role="group"
        aria-label={label}
        className="flex gap-0.5 rounded-lg bg-zinc-100 p-0.5 dark:bg-white/5"
      >
        {children}
      </div>
    </div>
  );
}

function segmentClass(active: boolean) {
  return clsx(
    "flex flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors focus:outline-none focus-visible:outline-2 focus-visible:outline-brand-600",
    active
      ? "bg-white text-zinc-900 shadow-xs dark:bg-white/15 dark:text-white"
      : "text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white",
  );
}

function ThemeSegmented() {
  const t = useTranslations("theme");
  const ts = useTranslations("shell");
  const { theme, setTheme } = useTheme();
  return (
    <Segmented label={ts("theme")}>
      {themeOptions.map(({ value, icon: Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={theme === value}
          aria-label={t(value)}
          title={t(value)}
          onClick={() => setTheme(value)}
          className={segmentClass(theme === value)}
        >
          <Icon aria-hidden="true" className="size-4" />
        </button>
      ))}
    </Segmented>
  );
}

function LanguageSegmented() {
  const ts = useTranslations("shell");
  const current = useLocale();
  const { setLocale, pending } = useSetLocale();
  return (
    <Segmented label={ts("language")}>
      {locales.map((locale) => (
        <button
          key={locale}
          type="button"
          lang={locale}
          disabled={pending}
          aria-pressed={current === locale}
          title={localeNames[locale]}
          onClick={() => setLocale(locale)}
          className={segmentClass(current === locale)}
        >
          {locale.toUpperCase()}
        </button>
      ))}
    </Segmented>
  );
}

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
        <MenuItem>
          <Link
            href="/account/security"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-zinc-700 data-focus:bg-zinc-100 dark:text-zinc-300 dark:data-focus:bg-white/5"
          >
            <ShieldCheckIcon aria-hidden="true" className="size-5 text-zinc-400" />
            {t("security")}
          </Link>
        </MenuItem>
        <MenuSeparator className="my-1 h-px bg-zinc-200 dark:bg-white/10" />
        <ThemeSegmented />
        <LanguageSegmented />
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

/** GET /v1/health, polled once a minute. */
export function ApiStatus() {
  const t = useTranslations("shell");
  const { data, isError } = useApiQuery("/v1/health", {}, () => sdk.platform.getHealth(), {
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
