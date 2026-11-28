"use client";

import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { CheckIcon } from "@heroicons/react/20/solid";
import { ComputerDesktopIcon, MoonIcon, SunIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";

const options = [
  { value: "light", icon: SunIcon },
  { value: "dark", icon: MoonIcon },
  { value: "system", icon: ComputerDesktopIcon },
] as const;

export function ThemeToggle() {
  const t = useTranslations("theme");
  const { theme, setTheme } = useTheme();

  return (
    <Menu>
      <MenuButton
        aria-label={t("label")}
        className="data-focus:outline-brand-600 grid size-9 place-items-center rounded-lg text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-900 focus:outline-none data-focus:outline-2 data-open:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-white dark:data-open:bg-white/5"
      >
        {/* CSS-driven so the icon is correct before hydration. */}
        <SunIcon aria-hidden="true" className="size-5 dark:hidden" />
        <MoonIcon aria-hidden="true" className="hidden size-5 dark:block" />
      </MenuButton>

      <MenuItems
        anchor="bottom end"
        transition
        className="z-50 w-40 origin-top-right rounded-xl bg-white p-1 shadow-lg ring-1 ring-zinc-900/5 transition duration-100 ease-out [--anchor-gap:8px] focus:outline-none data-closed:scale-95 data-closed:opacity-0 dark:bg-zinc-900 dark:ring-white/10"
      >
        {options.map(({ value, icon: Icon }) => (
          <MenuItem key={value}>
            <button
              type="button"
              onClick={() => setTheme(value)}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-zinc-700 data-focus:bg-zinc-100 dark:text-zinc-300 dark:data-focus:bg-white/5"
            >
              <Icon aria-hidden="true" className="size-4 text-zinc-400" />
              {t(value)}
              {theme === value && (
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
