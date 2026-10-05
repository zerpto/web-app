"use client";

import { Dialog, DialogBackdrop, DialogPanel } from "@headlessui/react";
import {
  Bars3Icon,
  BuildingOffice2Icon,
  CreditCardIcon,
  HomeIcon,
  KeyIcon,
  ShieldCheckIcon,
  UserGroupIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { RequireSession } from "@/components/auth/require-session";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { Spinner } from "@/components/ui/spinner";
import { $api } from "@/lib/api/query";
import { AccountMenu } from "./account-menu";
import { PastDueBanner } from "./past-due-banner";
import { WorkspaceSwitcher } from "./workspace-switcher";

type NavItem = {
  href: string;
  label: "dashboard" | "workspace" | "team" | "roles" | "apiKeys" | "billing";
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
};

const mainNav: NavItem[] = [{ href: "/dashboard", label: "dashboard", icon: HomeIcon }];

const settingsNav: NavItem[] = [
  { href: "/settings/workspace", label: "workspace", icon: BuildingOffice2Icon },
  { href: "/settings/team", label: "team", icon: UserGroupIcon },
  { href: "/settings/roles", label: "roles", icon: ShieldCheckIcon },
  { href: "/settings/api-keys", label: "apiKeys", icon: KeyIcon },
  { href: "/settings/billing", label: "billing", icon: CreditCardIcon },
];

/** Signed-in layout: sidebar on desktop, slide-over drawer on mobile. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations("shell");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <RequireSession
      fallback={
        <div className="grid min-h-dvh place-items-center">
          <Spinner className="size-6 text-zinc-400" />
        </div>
      }
    >
      <div className="min-h-dvh bg-white dark:bg-zinc-950">
        {/* Mobile drawer */}
        <Dialog open={sidebarOpen} onClose={setSidebarOpen} className="relative z-50 lg:hidden">
          <DialogBackdrop
            transition
            className="fixed inset-0 bg-zinc-950/40 backdrop-blur-sm transition-opacity duration-200 data-closed:opacity-0"
          />
          <div className="fixed inset-0 flex">
            <DialogPanel
              transition
              className="relative flex w-full max-w-72 flex-1 transition duration-200 ease-out data-closed:-translate-x-full"
            >
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label={t("closeSidebar")}
                className="absolute top-4 -right-12 grid size-9 place-items-center rounded-lg text-white"
              >
                <XMarkIcon aria-hidden="true" className="size-6" />
              </button>
              <SidebarContent onNavigate={() => setSidebarOpen(false)} />
            </DialogPanel>
          </div>
        </Dialog>

        {/* Desktop sidebar */}
        <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-72 lg:flex-col">
          <SidebarContent />
        </aside>

        {/* Mobile top bar */}
        <div className="sticky top-0 z-40 flex items-center gap-3 border-b border-zinc-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden dark:border-white/10 dark:bg-zinc-950/90">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label={t("openSidebar")}
            className="grid size-9 place-items-center rounded-lg text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-white/5"
          >
            <Bars3Icon aria-hidden="true" className="size-6" />
          </button>
          <Logo />
        </div>

        <main className="lg:pl-72">
          <PastDueBanner />
          <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-10 lg:py-10">{children}</div>
        </main>
      </div>
    </RequireSession>
  );
}

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const t = useTranslations("shell");

  return (
    <div className="flex grow flex-col gap-6 overflow-y-auto border-r border-zinc-200 bg-zinc-50 px-4 py-5 dark:border-white/10 dark:bg-zinc-900/50">
      <WorkspaceSwitcher />

      <nav className="flex flex-1 flex-col gap-6">
        <NavList items={mainNav} onNavigate={onNavigate} />
        <div>
          <p className="px-3 pb-2 text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
            {t("settings")}
          </p>
          <NavList items={settingsNav} onNavigate={onNavigate} />
        </div>
      </nav>

      <div className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <ApiStatus />
          <div className="flex items-center">
            <LocaleSwitcher />
            <ThemeToggle />
          </div>
        </div>
        <AccountMenu />
      </div>
    </div>
  );
}

function NavList({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const t = useTranslations("shell");
  const pathname = usePathname();

  return (
    <ul className="space-y-1">
      {items.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-600",
                active
                  ? "bg-white text-zinc-900 shadow-xs ring-1 ring-zinc-200 dark:bg-white/10 dark:text-white dark:ring-white/10"
                  : "text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-white",
              )}
            >
              <Icon
                aria-hidden="true"
                className={clsx(
                  "size-5 shrink-0",
                  active
                    ? "text-brand-600 dark:text-brand-400"
                    : "text-zinc-400 group-hover:text-zinc-600 dark:group-hover:text-zinc-300",
                )}
              />
              {t(label)}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** GET /v1/health, polled once a minute. */
function ApiStatus() {
  const t = useTranslations("shell");
  const { data, isError } = $api.useQuery("get", "/v1/health", {}, {
    refetchInterval: 60_000,
    retry: false,
  });
  if (!data && !isError) return <span />;

  const up = data?.status === "ok";
  return (
    <span className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
      <span
        aria-hidden="true"
        className={clsx("size-2 rounded-full", up ? "bg-accent-500" : "bg-danger-500")}
      />
      {up ? t("apiOperational") : t("apiDown")}
    </span>
  );
}
