"use client";

import { Menu, MenuButton, MenuItem, MenuItems, MenuSeparator } from "@headlessui/react";
import { ChevronDownIcon } from "@heroicons/react/16/solid";
import { ArrowRightStartOnRectangleIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { ONBOARDING_PATH } from "@/lib/auth/constants";
import { useSignOut } from "@/lib/auth/use-sign-out";
import { initials } from "@/lib/text";

const item =
  "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-zinc-700 data-focus:bg-zinc-100 dark:text-zinc-300 dark:data-focus:bg-white/5";

/**
 * Header account menu while creating a workspace: shows who is signed in, with a way out
 * (wrong account, or joining a team by invitation instead). Hidden on the other auth pages.
 */
export function OnboardingAccount() {
  const pathname = usePathname();
  return pathname === ONBOARDING_PATH ? <AccountMenu /> : null;
}

function AccountMenu() {
  const t = useTranslations("onboarding");
  const me = useApiQuery("/v1/auth/me", {}, () => sdk.authentication.getMe(), { retry: false });
  const signOut = useSignOut();
  const user = me.data?.user;

  return (
    <Menu>
      <MenuButton
        aria-label={t("account")}
        className="group data-focus:outline-brand-600 ml-1 flex items-center gap-2 rounded-full py-1 pr-2 pl-1 text-sm transition-colors hover:bg-zinc-100 focus:outline-none data-focus:outline-2 data-open:bg-zinc-100 dark:hover:bg-white/5 dark:data-open:bg-white/5"
      >
        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-zinc-900 text-[11px] font-semibold text-white dark:bg-white dark:text-zinc-900">
          {user ? initials(user.name) : ""}
        </span>
        <span className="hidden max-w-32 truncate font-medium text-zinc-700 sm:block dark:text-zinc-200">
          {user?.name.split(" ")[0]}
        </span>
        <ChevronDownIcon
          aria-hidden="true"
          className="size-4 text-zinc-400 transition-transform group-data-open:rotate-180"
        />
      </MenuButton>

      <MenuItems
        anchor="bottom end"
        transition
        className="z-50 w-64 origin-top-right rounded-xl bg-white p-1 shadow-lg ring-1 ring-zinc-900/5 transition duration-100 ease-out [--anchor-gap:8px] focus:outline-none data-closed:scale-95 data-closed:opacity-0 dark:bg-zinc-900 dark:ring-white/10"
      >
        <div className="flex items-center gap-3 px-2.5 py-2.5">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-zinc-900 text-xs font-semibold text-white dark:bg-white dark:text-zinc-900">
            {user ? initials(user.name) : ""}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-zinc-900 dark:text-white">
              {user?.name}
            </span>
            <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
              {user?.email}
            </span>
          </span>
        </div>
        <MenuSeparator className="my-1 h-px bg-zinc-200 dark:bg-white/10" />
        <MenuItem>
          <button type="button" onClick={signOut} className={item}>
            <ArrowRightStartOnRectangleIcon aria-hidden="true" className="size-5 text-zinc-400" />
            {t("signOut")}
          </button>
        </MenuItem>
      </MenuItems>
    </Menu>
  );
}
