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
          <WorkspaceBrand />
        </div>

        <main className="lg:pl-72">
          <PastDueBanner />
          <div className="mx-auto px-4 py-8 sm:px-6 lg:px-10 lg:py-10">{children}</div>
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

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const t = useTranslations("shell");
  const router = useRouter();
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const glass = "relative z-10 bg-zinc-50/70 px-4 backdrop-blur-md dark:bg-zinc-900/60";

  // Ctrl/Cmd+K jumps to the search box.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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
        className="absolute inset-0 flex flex-col gap-1.5 overflow-y-auto px-3 pt-[7.5rem] pb-[5.5rem]"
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
            <NavList items={topNav} onNavigate={onNavigate} />
            {groups.filter((group) => group.daily).map((group) => (
              <NavSection key={group.id} group={group} onNavigate={onNavigate} />
            ))}
            <NavList items={reportsNav} onNavigate={onNavigate} />
            {groups.filter((group) => !group.daily).map((group) => (
              <NavSection key={group.id} group={group} onNavigate={onNavigate} />
            ))}
          </>
        )}
      </nav>

      <div className={clsx(glass, "space-y-2 pt-2 pb-2")}>
        <WorkspaceSwitcher />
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
      </div>
      <div className="pointer-events-none flex-1" />
      <div className={clsx(glass, "border-t border-zinc-200/70 pt-3 pb-4 dark:border-white/10")}>
        <AccountMenu />
      </div>
    </div>
  );
}

/** Collapsible group; open by default, and always open while one of its pages is active. */
function NavSection({ group, onNavigate }: { group: NavGroup; onNavigate?: () => void }) {
  const t = useTranslations("shell");
  const name = t(`groups.${group.id}`);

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

function NavList({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const t = useTranslations("shell");
  const pathname = usePathname();

  return (
    <ul>
      {items.map(({ href, label, icon: Icon, badge }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "group flex items-center gap-2.5 rounded-md px-2.5 py-1 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-600",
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
              <span className="flex-1">{t(label as Parameters<typeof t>[0])}</span>
              {badge === "approvals" && <ApprovalsBadge />}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** How many approval requests wait for the signed-in user (hidden at zero). */
function ApprovalsBadge() {
  const t = useTranslations("shell");
  const { count, more } = useMyPendingApprovals();
  if (count === 0) return null;
  return (
    <span
      aria-label={t("pendingApprovals", { count })}
      className="grid min-w-5 place-items-center rounded-full bg-brand-600 px-1.5 py-0.5 text-xs font-semibold text-white tabular-nums"
    >
      {more ? `${count}+` : count}
    </span>
  );
}
