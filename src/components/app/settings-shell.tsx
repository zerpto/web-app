"use client";

import { ArrowLeftIcon } from "@heroicons/react/20/solid";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { RequireSession } from "@/components/auth/require-session";
import { PermissionsProvider } from "@/lib/permissions";
import { Spinner } from "@/components/ui/spinner";
import { AccountMenu } from "./account-menu";
import { FloatingShell, SidebarPanel, sidebarGlass } from "./floating-shell";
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
 * Settings area: the app's floating sidebar (`FloatingShell`) with the settings pages as its menu
 * and a way back to the app; on phones it is the same slide-over drawer. Workspace settings by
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
        {/* The same floating, frosted sidebar as the app, at the same width (`--shell-rail` is 18rem plus
        the 1.5rem gap around it); full-width blocks run on under it. There is no top bar: the way back
        to the app sits where the breadcrumbs are in the app, and the account menu is in the sidebar. */}
        <FloatingShell
          rail="lg:[--shell-rail:19.5rem]"
          sidebar={({ onNavigate }) => (
            <SidebarPanel>
              <div className={clsx(sidebarGlass(), "pt-3 pb-2")}>
                <div className="flex min-w-0 px-1 py-1">
                  <WorkspaceBrand />
                </div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">
                <p className="px-5 pt-3 pb-1 text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                  {t(heading)}
                </p>
                <SettingsMenu nav={nav} heading={heading} onNavigate={onNavigate} />
              </div>
              <div
                className={clsx(
                  sidebarGlass(),
                  "border-t border-zinc-200/70 pt-1 pb-1 dark:border-white/10",
                )}
              >
                <AccountMenu />
              </div>
            </SidebarPanel>
          )}
        >
          <nav aria-label={t("backToApp")}>
            <Link
              href="/dashboard"
              className="focus-visible:outline-brand-600 inline-flex items-center gap-1 rounded-sm px-0.5 py-px text-xs text-zinc-500 transition-colors hover:text-zinc-900 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-1 dark:text-zinc-400 dark:hover:text-white"
            >
              <ArrowLeftIcon aria-hidden="true" className="size-3.5 shrink-0" />
              {t("backToApp")}
            </Link>
          </nav>
          {children}
        </FloatingShell>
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
  onNavigate,
}: {
  nav: readonly ShellNavItem[];
  heading: "workspaceSettings" | "accountSettings";
  onNavigate?: () => void;
}) {
  const t = useTranslations("shell");
  const pathname = usePathname();
  const visible = useVisibleNav();
  const items = visible(nav).map(({ href, label, icon: Icon }) => {
    const active = pathname === href || pathname.startsWith(`${href}/`);
    return { href, active, Icon, text: t(label as Parameters<typeof t>[0]) };
  });

  return (
    <nav aria-label={t(heading)} className="flex flex-col px-3 py-1">
      {items.map(({ href, active, Icon, text }) => (
        <Link
          key={href}
          href={href}
          onClick={onNavigate}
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
