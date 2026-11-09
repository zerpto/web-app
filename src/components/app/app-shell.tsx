"use client";

import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  Disclosure,
  DisclosureButton,
  DisclosurePanel,
} from "@headlessui/react";
import { ChevronDownIcon, LockClosedIcon, MagnifyingGlassIcon } from "@heroicons/react/16/solid";
import { ChevronDoubleLeftIcon, ChevronDoubleRightIcon } from "@heroicons/react/20/solid";
import { Bars3Icon, XMarkIcon } from "@heroicons/react/24/outline";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { RequireSession } from "@/components/auth/require-session";
import { PermissionsProvider, useAccess } from "@/lib/permissions";
import { BreadcrumbsOverrideProvider } from "@/components/app/use-breadcrumbs";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { Spinner } from "@/components/ui/spinner";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useMyPendingApprovals } from "@/lib/approvals";
import { ONBOARDING_PATH } from "@/lib/auth/constants";
import { useSidebarCollapsed } from "@/lib/use-sidebar-collapsed";
import { AccountMenu } from "./account-menu";
import { PastDueBanner } from "./past-due-banner";
import {
  groups as allGroups,
  type NavGroup,
  type NavItem,
  reportsNav as allReportsNav,
  topNav as allTopNav,
} from "./nav-config";
import { settingsNav as allSettingsNav } from "./settings-nav";
import { useVisibleNav } from "./use-visible-nav";
import { ShortcutBadge, ShortcutProvider, useHotkey, useShortcut } from "./shortcuts";
import { WorkspaceBrand, WorkspaceSwitcher } from "./workspace-switcher";

/** Signed-in layout: sidebar on desktop, slide-over drawer on mobile. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations("shell");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useSidebarCollapsed();

  return (
    <RequireSession
      fallback={
        <div className="grid min-h-dvh place-items-center">
          <Spinner className="size-6 text-zinc-400" />
        </div>
      }
    >
      <PermissionsProvider>
        <ShortcutProvider>
          <RequireTenant />
          {/* `--shell-rail` is the desktop sidebar width: the menu, the page padding and list tables read it.
          The page is a light grey (white sections on it), so the blocks under the frosted menu show as bands. */}
          <div
            className={clsx(
              // "app-shell-bg",
              "min-h-dvh bg-purple-50 transition-[--shell-rail] duration-200 dark:bg-zinc-950",
              collapsed ? "lg:[--shell-rail:4rem]" : "lg:[--shell-rail:18rem]",
            )}
          >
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
            <aside className="hidden lg:fixed lg:inset-y-0 lg:z-30 lg:flex lg:w-(--shell-rail) lg:flex-col">
              <SidebarContent collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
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
              <WorkspaceBrand />
            </div>

            <main className="lg:pl-(--shell-rail)">
              <PastDueBanner />
              <div className="mx-auto px-(--gutter) lg:py-3">
                <BreadcrumbsOverrideProvider>
                  <Breadcrumbs />
                  {children}
                </BreadcrumbsOverrideProvider>
              </div>
            </main>
          </div>
        </ShortcutProvider>
      </PermissionsProvider>
    </RequireSession>
  );
}

/**
 * Signed in but without a workspace (registered and never finished onboarding, or removed
 * from every workspace): every app page needs a tenant, so send them to create one.
 */
function RequireTenant() {
  const router = useRouter();
  const me = useApiQuery("/v1/auth/me", {}, () => sdk.authentication.getMe());
  const missing = me.isSuccess && !me.data.tenant;
  useEffect(() => {
    if (missing) router.replace(ONBOARDING_PATH);
  }, [missing, router]);
  return null;
}

/**
 * `collapsed` is the desktop icon rail (icons with tooltips, avatars only); `onToggle` is passed on
 * desktop only, so the mobile drawer (always full) has no collapse button.
 */
function SidebarContent({
  onNavigate,
  collapsed = false,
  onToggle,
}: {
  onNavigate?: () => void;
  collapsed?: boolean;
  onToggle?: () => void;
}) {
  const t = useTranslations("shell");
  const router = useRouter();
  // Entries the user may not view are left out; a group with none left disappears.
  const visible = useVisibleNav();
  const topNav = useMemo(() => visible(allTopNav), [visible]);
  const reportsNav = useMemo(() => visible(allReportsNav), [visible]);
  const settingsNav = useMemo(() => visible(allSettingsNav), [visible]);
  const groups = useMemo(
    () =>
      allGroups
        .map((group) => ({ ...group, items: visible(group.items) }))
        .filter((group) => group.items.length > 0),
    [visible],
  );
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const glass = clsx(
    "relative z-10 bg-zinc-50/70 backdrop-blur-md dark:bg-zinc-900/60",
    collapsed ? "px-2" : "px-4",
  );

  useShortcut("k", t("searchMenu"), focusSearch);
  useHotkey("k", focusSearch);

  // The search box only exists in the full sidebar: expand first, then focus it once it is there.
  function focusSearch() {
    if (collapsed && onToggle) {
      onToggle();
      window.setTimeout(() => searchRef.current?.focus(), 250);
    } else {
      searchRef.current?.focus();
    }
  }

  // Every page that has a menu entry, with the section it lives in.
  const entries = useMemo(() => {
    const label = (key: string) => t(key as Parameters<typeof t>[0]);
    return [
      ...topNav.map((item) => ({ ...item, text: label(item.label), section: "" })),
      ...groups.flatMap((group) =>
        group.items.map((item) => ({
          ...item,
          text: label(item.label),
          section: t(`groups.${group.id}`),
        })),
      ),
      ...reportsNav.map((item) => ({ ...item, text: label(item.label), section: "" })),
      ...settingsNav.map((item) => ({
        ...item,
        text: label(item.label),
        section: t("groups.settings"),
      })),
    ];
  }, [t, topNav, groups, reportsNav, settingsNav]);

  const needle = query.trim().toLowerCase();
  const results = needle
    ? entries.filter((entry) => `${entry.text} ${entry.section}`.toLowerCase().includes(needle))
    : [];

  function open(href: string) {
    setQuery("");
    setActive(0);
    onNavigate?.();
    router.push(href);
  }

  return (
    // On desktop the menu is frosted glass: full-width blocks run on underneath it (`bleed`), and a
    // light blur keeps their row bands visible through it. The mobile drawer stays opaque.
    <div className="relative flex grow flex-col overflow-hidden border-r border-zinc-200 bg-zinc-50 shadow-xl lg:bg-zinc-50/55 lg:backdrop-blur-sm dark:border-white/10 dark:bg-zinc-900/50 dark:shadow-black/40 dark:lg:bg-zinc-900/45">
      {/* The list scrolls behind the translucent workspace and account bars. */}
      <nav
        aria-label={t("navigation")}
        className={clsx(
          "absolute inset-0 flex flex-col gap-1.5 overflow-y-auto pb-[5.5rem]",
          collapsed ? "px-2 pt-[10.5rem]" : "px-3 pt-[7.5rem]",
        )}
      >
        {needle ? (
          results.length ? (
            <ul id="menu-results">
              {results.map((entry, index) => (
                <li key={entry.href}>
                  <Link
                    href={entry.href}
                    id={`menu-result-${index}`}
                    aria-current={index === active ? "true" : undefined}
                    onMouseMove={() => setActive(index)}
                    onClick={() => {
                      setQuery("");
                      setActive(0);
                      onNavigate?.();
                    }}
                    className={clsx(
                      index === active &&
                        "bg-zinc-200/60 text-zinc-900 dark:bg-white/5 dark:text-white",
                      "group focus-visible:outline-brand-600 flex items-center gap-2.5 rounded-md px-2.5 py-1 text-[13px] font-medium text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900 focus-visible:outline-2 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-white",
                    )}
                  >
                    <entry.icon aria-hidden="true" className="size-4 shrink-0 text-zinc-400" />
                    <span className="flex-1 truncate">{entry.text}</span>
                    {entry.section && (
                      <span className="text-[11px] text-zinc-400">{entry.section}</span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-2.5 py-3 text-[13px] text-zinc-500 dark:text-zinc-400">
              {t("noMenuMatch")}
            </p>
          )
        ) : (
          <>
            <NavList items={topNav} onNavigate={onNavigate} collapsed={collapsed} />
            {groups
              .filter((group) => group.daily)
              .map((group) => (
                <NavSection
                  key={group.id}
                  group={group}
                  onNavigate={onNavigate}
                  collapsed={collapsed}
                />
              ))}
            <NavList items={reportsNav} onNavigate={onNavigate} collapsed={collapsed} />
            {groups
              .filter((group) => !group.daily)
              .map((group) => (
                <NavSection
                  key={group.id}
                  group={group}
                  onNavigate={onNavigate}
                  collapsed={collapsed}
                />
              ))}
          </>
        )}
      </nav>

      <div className={clsx(glass, "space-y-2 pt-2 pb-2")}>
        {collapsed ? (
          <div className="flex flex-col items-center gap-1.5">
            <WorkspaceSwitcher compact />
            <ToggleButton collapsed onToggle={onToggle} />
            <button
              type="button"
              onClick={focusSearch}
              aria-label={t("searchMenu")}
              title={t("searchMenu")}
              className="focus-visible:outline-brand-600 relative grid size-9 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-200/60 hover:text-zinc-900 focus-visible:outline-2 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-white"
            >
              <MagnifyingGlassIcon aria-hidden="true" className="size-4" />
              <ShortcutBadge
                shortcut="k"
                tone="neutral"
                className="absolute -right-0.5 -bottom-0.5"
              />
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-1">
              <div className="min-w-0 flex-1">
                <WorkspaceSwitcher />
              </div>
              <ToggleButton collapsed={false} onToggle={onToggle} />
            </div>
            <div className="relative">
              <MagnifyingGlassIcon
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-zinc-400"
              />
              <input
                ref={searchRef}
                type="search"
                value={query}
                aria-label={t("searchMenu")}
                placeholder={t("searchPlaceholder")}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActive(0);
                }}
                aria-controls={needle ? "menu-results" : undefined}
                aria-activedescendant={
                  needle && results.length ? `menu-result-${active}` : undefined
                }
                onKeyDown={(event) => {
                  if (event.key === "Escape") setQuery("");
                  if (!results.length) return;
                  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                    event.preventDefault();
                    const step = event.key === "ArrowDown" ? 1 : -1;
                    const next = (active + step + results.length) % results.length;
                    setActive(next);
                    document
                      .getElementById(`menu-result-${next}`)
                      ?.scrollIntoView({ block: "nearest" });
                  }
                  if (event.key === "Enter")
                    open(results[Math.min(active, results.length - 1)].href);
                }}
                className="focus:ring-brand-600 dark:focus:ring-brand-400 block w-full rounded-lg bg-white/80 py-1.5 pr-3 pl-8 text-[13px] text-zinc-900 ring-1 ring-zinc-200 ring-inset placeholder:text-zinc-400 focus:ring-2 focus:outline-none dark:bg-white/5 dark:text-white dark:ring-white/10"
              />
              <ShortcutBadge
                shortcut="k"
                tone="neutral"
                className="absolute top-1/2 right-2 -translate-y-1/2"
              />
            </div>
          </>
        )}
      </div>
      <div className="pointer-events-none flex-1" />
      <div className={clsx(glass, "border-t border-zinc-200/70 pt-1 pb-1 dark:border-white/10")}>
        <AccountMenu compact={collapsed} />
      </div>
    </div>
  );
}

/** Collapses the desktop sidebar to an icon rail and back (also Cmd/Ctrl+B, or Cmd/Ctrl+. then B). */
function ToggleButton({ collapsed, onToggle }: { collapsed: boolean; onToggle?: () => void }) {
  const t = useTranslations("shell");
  const name = t(collapsed ? "expandSidebar" : "collapseSidebar");
  useShortcut("b", name, onToggle);
  useHotkey("b", onToggle);
  if (!onToggle) return null;
  const label = `${name} (Ctrl/⌘ B)`;
  const Icon = collapsed ? ChevronDoubleRightIcon : ChevronDoubleLeftIcon;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      aria-expanded={!collapsed}
      title={label}
      className="focus-visible:outline-brand-600 relative grid size-9 shrink-0 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-200/60 hover:text-zinc-900 focus-visible:outline-2 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-white"
    >
      <Icon aria-hidden="true" className="size-4" />
      <ShortcutBadge shortcut="b" tone="neutral" className="absolute -right-0.5 -bottom-0.5" />
    </button>
  );
}

/** Collapsible group; open by default. In the icon rail the groups are flat, split by a thin rule. */
function NavSection({
  group,
  onNavigate,
  collapsed = false,
}: {
  group: NavGroup;
  onNavigate?: () => void;
  collapsed?: boolean;
}) {
  const t = useTranslations("shell");
  const name = t(`groups.${group.id}`);

  if (collapsed) {
    return (
      <div>
        <div aria-hidden="true" className="mx-2 mb-1 h-px bg-zinc-200 dark:bg-white/10" />
        <NavList items={group.items} onNavigate={onNavigate} collapsed />
      </div>
    );
  }

  return (
    <Disclosure as="div" defaultOpen>
      <DisclosureButton
        aria-label={t("toggleGroup", { name })}
        className="group focus-visible:outline-brand-600 flex w-full items-center justify-between rounded-md px-2.5 pt-2 pb-0.5 text-[11px] font-semibold tracking-wide text-zinc-500 uppercase hover:text-zinc-700 focus-visible:outline-2 dark:text-zinc-400 dark:hover:text-zinc-200"
      >
        {name}
        <ChevronDownIcon
          aria-hidden="true"
          className="size-3.5 transition-transform group-data-open:rotate-180"
        />
      </DisclosureButton>
      <DisclosurePanel>
        <NavList items={group.items} onNavigate={onNavigate} />
      </DisclosurePanel>
    </Disclosure>
  );
}

function NavList({
  items,
  onNavigate,
  collapsed = false,
}: {
  items: NavItem[];
  onNavigate?: () => void;
  collapsed?: boolean;
}) {
  const t = useTranslations("shell");
  const pathname = usePathname();
  const { locked } = useAccess();

  return (
    <ul>
      {items.map(({ href, label, icon: Icon, badge }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        const text = t(label as Parameters<typeof t>[0]);
        // A paid feature the plan doesn't include: still listed, with a lock; its page offers the trial.
        const isLocked = locked(href);
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              title={collapsed ? (isLocked ? t("paidFeature", { name: text }) : text) : undefined}
              className={clsx(
                "group focus-visible:outline-brand-600 relative flex items-center rounded-md text-[13px] font-medium transition-colors focus-visible:outline-2",
                collapsed ? "justify-center py-2" : "gap-2.5 px-2.5 py-1",
                active
                  ? "bg-white text-zinc-900 shadow-xs ring-1 ring-zinc-200 dark:bg-white/10 dark:text-white dark:ring-white/10"
                  : "text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-white",
              )}
            >
              <Icon
                aria-hidden="true"
                className={clsx(
                  collapsed ? "size-5" : "size-4",
                  "shrink-0",
                  active
                    ? "text-brand-600 dark:text-brand-400"
                    : "text-zinc-400 group-hover:text-zinc-600 dark:group-hover:text-zinc-300",
                )}
              />
              <span className={collapsed ? "sr-only" : "flex-1"}>{text}</span>
              {isLocked && (
                <>
                  <span className="sr-only">{t("paidFeatureLabel")}</span>
                  <LockClosedIcon
                    aria-hidden="true"
                    className={clsx(
                      "shrink-0 text-zinc-400 dark:text-zinc-500",
                      collapsed
                        ? "absolute top-1 right-1.5 size-3 rounded-full bg-zinc-100 p-px dark:bg-zinc-900"
                        : "size-3.5",
                    )}
                  />
                </>
              )}
              {badge === "approvals" && <ApprovalsBadge compact={collapsed} />}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** How many approval requests wait for the signed-in user (hidden at zero). `compact` is a dot on the icon. */
function ApprovalsBadge({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("shell");
  const { count, more } = useMyPendingApprovals();
  if (count === 0) return null;
  return (
    <span
      aria-label={t("pendingApprovals", { count })}
      className={
        compact
          ? "bg-brand-600 absolute top-1 right-2 size-2 rounded-full"
          : "bg-brand-600 grid min-w-5 place-items-center rounded-full px-1.5 py-0.5 text-xs font-semibold text-white tabular-nums"
      }
    >
      {compact ? null : more ? `${count}+` : count}
    </span>
  );
}
