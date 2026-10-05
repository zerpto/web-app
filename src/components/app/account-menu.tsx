"use client";

import { Menu, MenuButton, MenuItem, MenuItems, MenuSeparator } from "@headlessui/react";
import { ChevronUpDownIcon } from "@heroicons/react/20/solid";
import { ArrowRightStartOnRectangleIcon, ShieldCheckIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { $api } from "@/lib/api/query";
import { logout } from "@/lib/auth/auth-api";
import { initials } from "@/lib/text";

export function AccountMenu() {
  const t = useTranslations("shell");
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data } = $api.useQuery("get", "/v1/auth/me");
  const user = data?.user;

  async function signOut() {
    await logout();
    queryClient.clear();
    router.replace("/login");
  }

  return (
    <Menu>
      <MenuButton
        aria-label={t("accountMenu")}
        className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-zinc-200/60 focus:outline-none data-focus:outline-2 data-focus:outline-brand-600 data-open:bg-zinc-200/60 dark:hover:bg-white/5 dark:data-open:bg-white/5"
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-zinc-900 text-xs font-semibold text-white dark:bg-white dark:text-zinc-900">
          {user ? initials(user.name) : ""}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-zinc-900 dark:text-white">
            {user?.name ?? " "}
          </span>
          <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
            {user?.email ?? " "}
          </span>
        </span>
        <ChevronUpDownIcon aria-hidden="true" className="size-5 shrink-0 text-zinc-400" />
      </MenuButton>

      <MenuItems
        anchor="top start"
        transition
        className="z-50 w-(--button-width) min-w-56 origin-bottom-left rounded-xl bg-white p-1 shadow-lg ring-1 ring-zinc-900/5 transition duration-100 ease-out [--anchor-gap:6px] focus:outline-none data-closed:scale-95 data-closed:opacity-0 dark:bg-zinc-900 dark:ring-white/10"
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
      </MenuItems>
    </Menu>
  );
}
