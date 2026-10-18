"use client";

import {
  Dialog,
  DialogBackdrop,
  DialogPanel,
  Disclosure,
  DisclosureButton,
  DisclosurePanel,
} from "@headlessui/react";
import { ChevronDownIcon, MagnifyingGlassIcon } from "@heroicons/react/16/solid";
import { ChevronDoubleLeftIcon, ChevronDoubleRightIcon } from "@heroicons/react/20/solid";
import {
  Bars3Icon,
  BanknotesIcon,
  BookOpenIcon,
  BuildingStorefrontIcon,
  CalendarDaysIcon,
  AdjustmentsHorizontalIcon,
  ArchiveBoxIcon,
  ArrowTrendingDownIcon,
  DocumentCheckIcon,
  Squares2X2Icon,
  ArrowPathRoundedSquareIcon,
  ArrowsRightLeftIcon,
  BuildingLibraryIcon,
  CheckBadgeIcon,
  ChartBarIcon,
  ClipboardDocumentCheckIcon,
  ClipboardDocumentListIcon,
  CubeIcon,
  CubeTransparentIcon,
  DocumentTextIcon,
  HomeIcon,
  HomeModernIcon,
  InboxArrowDownIcon,
  QueueListIcon,
  ReceiptPercentIcon,
  ReceiptRefundIcon,
  TruckIcon,
  UsersIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { RequireSession } from "@/components/auth/require-session";
import { Spinner } from "@/components/ui/spinner";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useMyPendingApprovals } from "@/lib/approvals";
import { ONBOARDING_PATH } from "@/lib/auth/constants";
import { useSidebarCollapsed } from "@/lib/use-sidebar-collapsed";
import { AccountMenu } from "./account-menu";
import { PastDueBanner } from "./past-due-banner";
import { settingsNav } from "./settings-nav";
import { WorkspaceBrand, WorkspaceSwitcher } from "./workspace-switcher";

type Icon = React.ComponentType<React.SVGProps<SVGSVGElement>>;
type NavItem = { href: string; label: string; icon: Icon; badge?: "approvals" };
type NavGroup = {
  id: "sales" | "purchases" | "inventory" | "accounting" | "taxAssets" | "catalog";
  items: NavItem[];
  /** Placed above the Reports link (the day-to-day groups); the rest go below it. */
  daily?: boolean;
};

const topNav: NavItem[] = [
  { href: "/dashboard", label: "dashboard", icon: HomeIcon },
  { href: "/approvals", label: "nav.approvals", icon: CheckBadgeIcon, badge: "approvals" },
];
const reportsNav: NavItem[] = [{ href: "/reports", label: "nav.reports", icon: ChartBarIcon }];

/** Grouped by workflow; each group collapses. Labels are keys under `shell`. */
const groups: NavGroup[] = [
  {
    id: "sales",
    daily: true,
    items: [
      { href: "/sales/quotations", label: "nav.quotations", icon: ClipboardDocumentListIcon },
      { href: "/sales/orders", label: "nav.salesOrders", icon: ClipboardDocumentCheckIcon },
      { href: "/sales/deliveries", label: "nav.deliveries", icon: TruckIcon },
      { href: "/sales/invoices", label: "nav.invoices", icon: DocumentTextIcon },
      { href: "/sales/payments", label: "nav.customerPayments", icon: BanknotesIcon },
      { href: "/sales/customers", label: "nav.customers", icon: UsersIcon },
    ],
  },
  {
    id: "purchases",
    daily: true,
    items: [
      { href: "/purchases/orders", label: "nav.purchaseOrders", icon: ClipboardDocumentCheckIcon },
      { href: "/purchases/receipts", label: "nav.receipts", icon: InboxArrowDownIcon },
      { href: "/purchases/bills", label: "nav.bills", icon: ReceiptRefundIcon },
      { href: "/purchases/payments", label: "nav.vendorPayments", icon: BanknotesIcon },
      { href: "/purchases/vendors", label: "nav.vendors", icon: BuildingStorefrontIcon },
    ],
  },
  {
    id: "inventory",
    daily: true,
    items: [
      { href: "/inventory/stock", label: "nav.stock", icon: CubeTransparentIcon },
      { href: "/inventory/movements", label: "nav.movements", icon: ArrowsRightLeftIcon },
      { href: "/inventory/adjustments", label: "nav.adjustments", icon: AdjustmentsHorizontalIcon },
      { href: "/inventory/transfers", label: "nav.transfers", icon: ArrowPathRoundedSquareIcon },
      { href: "/inventory/warehouses", label: "nav.warehouses", icon: HomeModernIcon },
    ],
  },
  {
    id: "accounting",
    daily: true,
    items: [
      { href: "/accounting/bank", label: "nav.bank", icon: BuildingLibraryIcon },
      { href: "/accounting/journal", label: "nav.journal", icon: QueueListIcon },
      { href: "/accounting/accounts", label: "nav.accounts", icon: BookOpenIcon },
      { href: "/accounting/periods", label: "nav.periods", icon: CalendarDaysIcon },
    ],
  },
  {
    id: "taxAssets",
    daily: true,
    items: [
      { href: "/accounting/tax-invoices", label: "nav.taxInvoices", icon: DocumentCheckIcon },
      { href: "/accounting/withholdings", label: "nav.withholdings", icon: ReceiptPercentIcon },
      { href: "/accounting/assets", label: "nav.fixedAssets", icon: ArchiveBoxIcon },
      { href: "/accounting/depreciation", label: "nav.depreciation", icon: ArrowTrendingDownIcon },
    ],
  },
  {
    id: "catalog",
    items: [
      { href: "/catalog/items", label: "nav.items", icon: CubeIcon },
      { href: "/catalog/tax-rates", label: "nav.taxRates", icon: ReceiptPercentIcon },
      { href: "/catalog/asset-categories", label: "nav.assetCategories", icon: Squares2X2Icon },
    ],
  },
];

/** Signed-in layout: sidebar on desktop, slide-over drawer on mobile. */
export function AppShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations("shell");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useSidebarCollapsed();

  // Ctrl/Cmd+B toggles the desktop sidebar.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "b") {
        if (event.target instanceof HTMLElement && event.target.isContentEditable) return;
        event.preventDefault();
        setCollapsed(!collapsed);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [collapsed, setCollapsed]);

  return (
    <RequireSession
      fallback={
        <div className="grid min-h-dvh place-items-center">
          <Spinner className="size-6 text-zinc-400" />
        </div>
      }
    >
      <RequireTenant />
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
        <aside
          className={clsx(
            "hidden transition-[width] duration-200 lg:fixed lg:inset-y-0 lg:flex lg:flex-col",
            collapsed ? "lg:w-16" : "lg:w-72",
          )}
        >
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

        <main className={clsx("transition-[padding] duration-200", collapsed ? "lg:pl-16" : "lg:pl-72")}>
          <PastDueBanner />
          <div className="mx-auto px-(--gutter) py-4 lg:py-6">{children}</div>
        </main>
      </div>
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
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const glass = clsx("relative z-10 bg-zinc-50/70 backdrop-blur-md dark:bg-zinc-900/60", collapsed ? "px-2" : "px-4");

  // Ctrl/Cmd+K jumps to the search box.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        focusSearch();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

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
        group.items.map((item) => ({ ...item, text: label(item.label), section: t(`groups.${group.id}`) })),
      ),
      ...reportsNav.map((item) => ({ ...item, text: label(item.label), section: "" })),
      ...settingsNav.map((item) => ({ ...item, text: label(item.label), section: t("groups.settings") })),
    ];
  }, [t]);

  const needle = query.trim().toLowerCase();
  const results = needle
    ? entries.filter((entry) => `${entry.text} ${entry.section}`.toLowerCase().includes(needle))
    : [];

  function open(href: string) {
    setQuery("");
    onNavigate?.();
    router.push(href);
  }

  return (
    <div className="relative flex grow flex-col overflow-hidden border-r border-zinc-200 bg-zinc-50 dark:border-white/10 dark:bg-zinc-900/50">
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
            <ul>
              {results.map((entry) => (
                <li key={entry.href}>
                  <Link
                    href={entry.href}
                    onClick={() => {
                      setQuery("");
                      onNavigate?.();
                    }}
                    className="group flex items-center gap-2.5 rounded-md px-2.5 py-1 text-[13px] font-medium text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-white"
                  >
                    <entry.icon aria-hidden="true" className="size-4 shrink-0 text-zinc-400" />
                    <span className="flex-1 truncate">{entry.text}</span>
                    {entry.section && <span className="text-[11px] text-zinc-400">{entry.section}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-2.5 py-3 text-[13px] text-zinc-500 dark:text-zinc-400">{t("noMenuMatch")}</p>
          )
        ) : (
          <>
            <NavList items={topNav} onNavigate={onNavigate} collapsed={collapsed} />
            {groups.filter((group) => group.daily).map((group) => (
              <NavSection key={group.id} group={group} onNavigate={onNavigate} collapsed={collapsed} />
            ))}
            <NavList items={reportsNav} onNavigate={onNavigate} collapsed={collapsed} />
            {groups.filter((group) => !group.daily).map((group) => (
              <NavSection key={group.id} group={group} onNavigate={onNavigate} collapsed={collapsed} />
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
              className="grid size-9 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-200/60 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-white"
            >
              <MagnifyingGlassIcon aria-hidden="true" className="size-4" />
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
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setQuery("");
                  if (event.key === "Enter" && results[0]) open(results[0].href);
                }}
                className="block w-full rounded-lg bg-white/80 py-1.5 pr-3 pl-8 text-[13px] text-zinc-900 ring-1 ring-zinc-200 ring-inset placeholder:text-zinc-400 focus:ring-2 focus:ring-brand-600 focus:outline-none dark:bg-white/5 dark:text-white dark:ring-white/10 dark:focus:ring-brand-400"
              />
            </div>
          </>
        )}
      </div>
      <div className="pointer-events-none flex-1" />
      <div className={clsx(glass, "border-t border-zinc-200/70 pt-3 pb-4 dark:border-white/10")}>
        <AccountMenu compact={collapsed} />
      </div>
    </div>
  );
}

/** Collapses the desktop sidebar to an icon rail and back (also Ctrl/Cmd+B). */
function ToggleButton({ collapsed, onToggle }: { collapsed: boolean; onToggle?: () => void }) {
  const t = useTranslations("shell");
  if (!onToggle) return null;
  const label = `${t(collapsed ? "expandSidebar" : "collapseSidebar")} (Ctrl/⌘ B)`;
  const Icon = collapsed ? ChevronDoubleRightIcon : ChevronDoubleLeftIcon;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      aria-expanded={!collapsed}
      title={label}
      className="grid size-9 shrink-0 place-items-center rounded-lg text-zinc-500 hover:bg-zinc-200/60 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-white"
    >
      <Icon aria-hidden="true" className="size-4" />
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
        className="group flex w-full items-center justify-between rounded-md px-2.5 pt-2 pb-0.5 text-[11px] font-semibold tracking-wide text-zinc-500 uppercase hover:text-zinc-700 focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-zinc-400 dark:hover:text-zinc-200"
      >
        {name}
        <ChevronDownIcon aria-hidden="true" className="size-3.5 transition-transform group-data-open:rotate-180" />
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

  return (
    <ul>
      {items.map(({ href, label, icon: Icon, badge }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        const text = t(label as Parameters<typeof t>[0]);
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              title={collapsed ? text : undefined}
              className={clsx(
                "group relative flex items-center rounded-md text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-600",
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
          ? "absolute top-1 right-2 size-2 rounded-full bg-brand-600"
          : "grid min-w-5 place-items-center rounded-full bg-brand-600 px-1.5 py-0.5 text-xs font-semibold text-white tabular-nums"
      }
    >
      {compact ? null : more ? `${count}+` : count}
    </span>
  );
}
