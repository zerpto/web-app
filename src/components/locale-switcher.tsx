"use client";

import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { CheckIcon } from "@heroicons/react/20/solid";
import { LanguageIcon } from "@heroicons/react/24/outline";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LOCALE_COOKIE, localeNames, locales, type Locale } from "@/i18n/config";

/** Writes the locale cookie and re-renders server components with the new messages. */
export function useSetLocale() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function setLocale(locale: Locale) {
    document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
    startTransition(() => router.refresh());
  }

  return { setLocale, pending };
}

export function LocaleSwitcher() {
  const t = useTranslations("language");
  const current = useLocale();
  const { setLocale, pending } = useSetLocale();

  return (
    <Menu>
      <MenuButton
        aria-label={t("label")}
        disabled={pending}
        className="data-focus:outline-brand-600 inline-flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-zinc-500 uppercase transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus:outline-none data-focus:outline-2 data-open:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-white dark:data-open:bg-white/5"
      >
        <LanguageIcon aria-hidden="true" className="size-5" />
        {current}
      </MenuButton>
      <MenuItems
        anchor="bottom end"
        transition
        className="z-50 w-48 origin-top-right rounded-xl bg-white p-1 shadow-lg ring-1 ring-zinc-900/5 transition duration-100 ease-out [--anchor-gap:8px] focus:outline-none data-closed:scale-95 data-closed:opacity-0 dark:bg-zinc-900 dark:ring-white/10"
      >
        {locales.map((locale) => (
          <MenuItem key={locale}>
            <button
              type="button"
              lang={locale}
              onClick={() => setLocale(locale)}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-zinc-700 data-focus:bg-zinc-100 dark:text-zinc-300 dark:data-focus:bg-white/5"
            >
              {localeNames[locale]}
              {current === locale && (
                <CheckIcon
                  aria-hidden="true"
                  className="text-brand-600 dark:text-brand-400 ml-auto size-4"
                />
              )}
            </button>
          </MenuItem>
        ))}
      </MenuItems>
    </Menu>
  );
}
