"use client";

import { ArrowLeftIcon } from "@heroicons/react/20/solid";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { RequireSession } from "@/components/auth/require-session";
import { PermissionsProvider } from "@/lib/permissions";
import { QueryError } from "@/components/ui/page";
import { Spinner } from "@/components/ui/spinner";
import { AccountMenu } from "./account-menu";
import { FloatingShell, SidebarPanel, sidebarGlass } from "./floating-shell";
import { accountNav } from "./account-nav";
import { MenuProvider, useServerMenu } from "./menu-context";
import type { NavItem } from "./nav-config";
import { MenuSections, MenuSkeleton, NavList } from "./nav-list";
import { useVisibleNav } from "./use-visible-nav";
import { WorkspaceBrand } from "./workspace-switcher";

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
 * and a way back to the app; on phones it is the same slide-over drawer. Workspace settings, from
 * the server menu, by default; `AccountShell` passes the account pages instead.
 */
export function SettingsShell({
  children,
  nav,
  heading = "workspaceSettings",
}: {
  children: React.ReactNode;
  nav?: readonly NavItem[];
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
      <MenuProvider>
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
      </MenuProvider>
    </RequireSession>
  );
}

/**
 * The settings menu, or with `nav` (the account pages) that list. It is its own component so the
 * permission lookup only runs inside `RequireSession`, once there is a session.
 */
function SettingsMenu({
  nav,
  heading,
  onNavigate,
}: {
  nav?: readonly NavItem[];
  heading: "workspaceSettings" | "accountSettings";
  onNavigate?: () => void;
}) {
  const t = useTranslations("shell");

  return (
    <nav aria-label={t(heading)} className="flex flex-col gap-1.5 px-3 py-1">
      {nav ? (
        <AccountPages nav={nav} onNavigate={onNavigate} />
      ) : (
        <WorkspacePages onNavigate={onNavigate} />
      )}
    </nav>
  );
}

function AccountPages({ nav, onNavigate }: { nav: readonly NavItem[]; onNavigate?: () => void }) {
  const visible = useVisibleNav();
  return <NavList items={visible(nav)} onNavigate={onNavigate} />;
}

/** The workspace settings menu of `GET /v1/iam/menu`, with its groups. */
function WorkspacePages({ onNavigate }: { onNavigate?: () => void }) {
  const t = useTranslations("shell");
  const { status, settings, retry } = useServerMenu();

  if (status === "loading") return <MenuSkeleton />;
  if (status === "error") return <QueryError compact="text" error={null} onRetry={retry} />;
  if (settings.length === 0) {
    return (
      <p className="px-2.5 py-2 text-[13px] text-zinc-500 dark:text-zinc-400">
        {t("noSettingsMenu")}
      </p>
    );
  }
  return <MenuSections sections={settings} onNavigate={onNavigate} />;
}
