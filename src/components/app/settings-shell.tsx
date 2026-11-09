"use client";

import { ArrowLeftIcon } from "@heroicons/react/20/solid";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { RequireSession } from "@/components/auth/require-session";
import { PermissionsProvider } from "@/lib/permissions";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import { Spinner } from "@/components/ui/spinner";
import { PastDueBanner } from "./past-due-banner";
import { accountNav } from "./account-nav";
import { settingsNav } from "./settings-nav";
import { useVisibleNav } from "./use-visible-nav";
import { WorkspaceBrand } from "./workspace-switcher";

type ShellNavItem = {
  href: string;
  label: string;
  icon: React.ComponentType<React.SVGProps<SVGSVGElement>>;
};

/** The signed-in person's own settings (`/account`): the same frame, with the account pages as its menu. */
export function AccountShell({ children }: { children: React.ReactNode }) {
  return (
    <SettingsShell nav={accountNav} heading="accountSettings">
      {children}
    </SettingsShell>
  );
}

/**
 * Settings area: its own layout with the settings pages as a left menu, and a way back to the
 * app. On narrow screens the menu becomes a scrollable strip above the page. Workspace settings by
 * default; `AccountShell` passes the account pages instead.
 */
export function SettingsShell({
  children,
  nav = settingsNav,
  heading = "workspaceSettings",
}: {
  children: React.ReactNode;
  nav?: readonly ShellNavItem[];
  heading?: "workspaceSettings" | "accountSettings";
}) {
  const t = useTranslations("shell");

  return (
    <RequireSession
      fallback={
        <div className="grid min-h-dvh place-items-center">
          <Spinner className="size-6 text-zinc-400" />
        </div>
      }
    >
      <PermissionsProvider>
        {/* `--shell-rail` is the settings menu width on desktop; full-width blocks run on under the frosted menu. */}
        <div className="min-h-dvh bg-zinc-100 lg:[--shell-rail:16rem] dark:bg-zinc-950">
          <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-zinc-200 bg-white/90 px-4 py-3 backdrop-blur sm:px-6 dark:border-white/10 dark:bg-zinc-950/90">
            <Link
              href="/dashboard"
              aria-label={t("backToApp")}
              className="focus-visible:outline-brand-600 min-w-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4"
            >
              <WorkspaceBrand />
            </Link>
            <div className="flex items-center gap-1">
              <LocaleSwitcher />
              <ThemeToggle />
            </div>
          </header>
          <div className="lg:ml-(--shell-rail)">
            <PastDueBanner />
          </div>

          <div>
            <aside className="border-b border-zinc-200 bg-zinc-50 lg:fixed lg:top-[57px] lg:bottom-0 lg:left-0 lg:z-30 lg:w-(--shell-rail) lg:overflow-y-auto lg:border-r lg:border-b-0 lg:bg-zinc-50/55 lg:backdrop-blur-sm dark:border-white/10 dark:bg-zinc-900/50 dark:lg:bg-zinc-900/45">
              <Link
                href="/dashboard"
                className="focus-visible:outline-brand-600 mx-3 mt-3 inline-flex items-center gap-2 rounded-md px-2.5 py-1 text-[13px] font-medium text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900 focus-visible:outline-2 lg:mt-4 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-white"
              >
                <ArrowLeftIcon aria-hidden="true" className="size-4 text-zinc-400" />
                {t("backToApp")}
              </Link>
              <p className="hidden px-5 pt-4 pb-2 text-xs font-semibold tracking-wide text-zinc-500 uppercase lg:block dark:text-zinc-400">
                {t(heading)}
              </p>
              <SettingsMenu nav={nav} heading={heading} />
            </aside>

            <main className="min-w-0 px-(--gutter) py-2 lg:ml-(--shell-rail) lg:py-2">
              {children}
            </main>
          </div>
        </div>
      </PermissionsProvider>
    </RequireSession>
  );
}

/**
 * The menu entries the user may view. It is its own component so the permission lookup only runs
 * inside `RequireSession`, once there is a session.
 */
function SettingsMenu({
  nav,
  heading,
}: {
  nav: readonly ShellNavItem[];
  heading: "workspaceSettings" | "accountSettings";
}) {
  const t = useTranslations("shell");
  const pathname = usePathname();
  const visible = useVisibleNav();
  const items = visible(nav).map(({ href, label, icon: Icon }) => {
    const active = pathname === href || pathname.startsWith(`${href}/`);
    return { href, active, Icon, text: t(label as Parameters<typeof t>[0]) };
  });

  return (
    <nav aria-label={t(heading)} className="flex overflow-x-auto px-3 py-2 lg:flex-col lg:pt-1">
      {items.map(({ href, active, Icon, text }) => (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          className={clsx(
            "group focus-visible:outline-brand-600 flex shrink-0 items-center gap-2.5 rounded-md px-2.5 py-1 text-[13px] font-medium whitespace-nowrap transition-colors focus-visible:outline-2",
            active
              ? "bg-white text-zinc-900 shadow-xs ring-1 ring-zinc-200 dark:bg-white/10 dark:text-white dark:ring-white/10"
              : "text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-white",
          )}
        >
          <Icon
            aria-hidden="true"
            className={clsx(
              "size-4 shrink-0",
              active
                ? "text-brand-600 dark:text-brand-400"
                : "text-zinc-400 group-hover:text-zinc-600 dark:group-hover:text-zinc-300",
            )}
          />
          {text}
        </Link>
      ))}
    </nav>
  );
}
