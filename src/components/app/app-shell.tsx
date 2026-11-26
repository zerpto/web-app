"use client";

import { Disclosure, DisclosureButton, DisclosurePanel } from "@headlessui/react";
import { ChevronDownIcon, LockClosedIcon, MagnifyingGlassIcon } from "@heroicons/react/16/solid";
import { ChevronDoubleLeftIcon, ChevronDoubleRightIcon, PlusIcon } from "@heroicons/react/20/solid";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { RequireSession } from "@/components/auth/require-session";
import { PermissionsProvider, useAccess } from "@/lib/permissions";
import { BreadcrumbsOverrideProvider } from "@/components/app/use-breadcrumbs";
import { Breadcrumbs } from "@/components/ui/breadcrumbs";
import { QueryError } from "@/components/ui/page";
import { Bone } from "@/components/ui/skeletons";
import { Spinner } from "@/components/ui/spinner";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useMyPendingApprovals } from "@/lib/approvals";
import { ONBOARDING_PATH } from "@/lib/auth/constants";
import { useSidebarCollapsed } from "@/lib/use-sidebar-collapsed";
import { AccountMenu } from "./account-menu";
import { FloatingShell, SidebarPanel, sidebarGlass } from "./floating-shell";
import { MenuProvider, useServerMenu } from "./menu-context";
import type { NavGroup, NavItem } from "./nav-config";
import { settingsNav as allSettingsNav } from "./settings-nav";
import { useVisibleNav } from "./use-visible-nav";
import { ShortcutBadge, ShortcutProvider, useHotkey, useShortcut } from "./shortcuts";
import { WorkspaceSwitcher } from "./workspace-switcher";

/** Signed-in layout: sidebar on desktop, slide-over drawer on mobile. */
export function AppShell({ children }: { children: React.ReactNode }) {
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
          <MenuProvider>
            {/* `--shell-rail` is the desktop sidebar's footprint: the floating menu plus the gap around it
            (`p-3`, so 1.5rem more than the menu itself). The page padding and list tables read it. */}
            <FloatingShell
              rail={collapsed ? "lg:[--shell-rail:5.5rem]" : "lg:[--shell-rail:19.5rem]"}
              sidebar={({ mobile, onNavigate }) =>
                mobile ? (
                  <SidebarContent onNavigate={onNavigate} />
                ) : (
                  <SidebarContent collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
                )
              }
            >
              <BreadcrumbsOverrideProvider>
                <Breadcrumbs />
                {children}
              </BreadcrumbsOverrideProvider>
            </FloatingShell>
          </MenuProvider>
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
  // The main menu comes from the API, already filtered to what the user may see. The settings pages
  // are the app's own: entries the user may not view are left out here.
  const { status, sections } = useServerMenu();
  const visible = useVisibleNav();
  const settingsNav = useMemo(() => visible(allSettingsNav), [visible]);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const glass = sidebarGlass(collapsed);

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
      ...sections.flatMap((block) => {
        const items = block.type === "group" ? block.group.items : block.items;
        const section =
          block.type === "group" ? (block.group.title ?? t(`groups.${block.group.id}`)) : "";
        return items.map((item) => ({
          ...item,
          text: item.title ?? label(item.label),
          section,
        }));
      }),
      ...settingsNav.map((item) => ({
        ...item,
        text: label(item.label),
        section: t("groups.settings"),
      })),
    ];
  }, [t, sections, settingsNav]);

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
    <SidebarPanel>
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
          ) : status === "ready" ? (
            <p className="px-2.5 py-3 text-[13px] text-zinc-500 dark:text-zinc-400">
              {t("noMenuMatch")}
            </p>
          ) : (
            <MenuStatus collapsed={collapsed} />
          )
        ) : status !== "ready" ? (
          <MenuStatus collapsed={collapsed} />
        ) : (
          sections.map((section) =>
            section.type === "group" ? (
              <NavSection
                key={section.key}
                group={section.group}
                onNavigate={onNavigate}
                collapsed={collapsed}
              />
            ) : (
              <NavList
                key={section.key}
                items={section.items}
                onNavigate={onNavigate}
                collapsed={collapsed}
              />
            ),
          )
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
    </SidebarPanel>
  );
}

/** In place of the menu while it loads, or when it couldn't be loaded. */
function MenuStatus({ collapsed }: { collapsed: boolean }) {
  const t = useTranslations("shell");
  const { status, retry } = useServerMenu();

  if (status === "error") {
    return <QueryError compact={collapsed ? "icon" : "text"} error={null} onRetry={retry} />;
  }

  return (
    <div
      role="status"
      aria-busy="true"
      className={clsx("animate-pulse space-y-3 py-1", collapsed ? "px-2" : "px-2.5")}
    >
      <span className="sr-only">{t("menuLoading")}</span>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className={clsx("flex items-center gap-2.5", collapsed && "justify-center")}>
          <Bone className="size-4 shrink-0" />
          {!collapsed && <Bone className={clsx("h-3", i % 2 ? "w-24" : "w-32")} />}
        </div>
      ))}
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
  const name = group.title ?? t(`groups.${group.id}`);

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
  const { locked, can, permissionLocked, readOnly } = useAccess();

  return (
    <ul>
      {items.map(({ href, label, title, icon: Icon, badge, creatable, extension }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        const text = title ?? t(label as Parameters<typeof t>[0]);
        // A paid feature the plan doesn't include: still listed, with a lock; its page offers the trial.
        // An extension's entry is judged by its permission; the app's own by its path.
        const isLocked = extension
          ? Boolean(extension.permission && permissionLocked(extension.permission))
          : locked(href);
        const mayCreate = extension ? !readOnly : can("manage", href);
        const showCreate = creatable && !collapsed && !isLocked && mayCreate;
        const createHref = extension?.createHref ?? `${href}/new`;
        return (
          <li key={href} className="group/item relative">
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
            {showCreate && (
              <Link
                href={createHref}
                onClick={onNavigate}
                aria-label={t("createNew", { name: text })}
                title={t("createNew", { name: text })}
                className="focus-visible:outline-brand-600 absolute inset-y-0 right-1 my-auto hidden size-6 items-center justify-center rounded text-zinc-400 group-focus-within/item:flex group-hover/item:flex hover:bg-zinc-300/60 hover:text-zinc-900 focus-visible:outline-2 dark:hover:bg-white/10 dark:hover:text-white"
              >
                <PlusIcon aria-hidden="true" className="size-4" />
              </Link>
            )}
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
