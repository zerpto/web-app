import {
  ArrowDownTrayIcon,
  ArrowsUpDownIcon,
  BanknotesIcon,
  BookOpenIcon,
  BuildingStorefrontIcon,
  CalendarDaysIcon,
  AdjustmentsHorizontalIcon,
  ArchiveBoxIcon,
  ArrowTrendingDownIcon,
  DocumentCheckIcon,
  DocumentMagnifyingGlassIcon,
  Squares2X2Icon,
  ArrowPathRoundedSquareIcon,
  ArrowsRightLeftIcon,
  BuildingLibraryIcon,
  CheckBadgeIcon,
  ChartBarIcon,
  ClipboardDocumentCheckIcon,
  ClipboardDocumentListIcon,
  CreditCardIcon,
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
} from "@heroicons/react/24/outline";
import { isPageEnabled } from "@/lib/enabled-pages";

export type Icon = React.ComponentType<React.SVGProps<SVGSVGElement>>;
export type NavItem = {
  href: string;
  label: string;
  icon: Icon;
  badge?: "approvals";
  /** Has a `${href}/new` page: the menu shows a "+" shortcut to it. */
  creatable?: boolean;
  /** Name from the server menu, already translated; it wins over `label`. */
  title?: string;
  /**
   * Set for an extension's page: access follows the entry's permission, not the path, and the
   * "+" shortcut goes to the entry's own create route.
   */
  extension?: { permission: string | null; createHref?: string };
};
export type NavGroup = {
  id: "sales" | "purchases" | "inventory" | "accounting" | "taxAssets" | "catalog";
  items: NavItem[];
  /** Name from the server menu, already translated; it wins over the `id`'s own label. */
  title?: string;
};

const allTopNav: NavItem[] = [
  { href: "/dashboard", label: "dashboard", icon: HomeIcon },
  { href: "/approvals", label: "nav.approvals", icon: CheckBadgeIcon },
];
const allReportsNav: NavItem[] = [{ href: "/reports", label: "nav.reports", icon: ChartBarIcon }];

/**
 * Grouped by workflow. Labels are keys under `shell`.
 *
 * This is not the sidebar, which comes from `GET /v1/iam/menu` (`menu-context.tsx`). It is what the
 * app knows about its own pages: which routes a menu entry may point at, and the name and icon of a
 * page the menu has no entry for (page titles, breadcrumbs, the plan-locked view).
 */
const allGroups: NavGroup[] = [
  {
    id: "sales",
    items: [
      { href: "/sales/quotations", label: "nav.quotations", icon: ClipboardDocumentListIcon },
      { href: "/sales/orders", label: "nav.salesOrders", icon: ClipboardDocumentCheckIcon },
      { href: "/sales/deliveries", label: "nav.deliveries", icon: TruckIcon },
      { href: "/sales/invoices", label: "nav.invoices", icon: DocumentTextIcon },
      { href: "/sales/payments", label: "nav.customerPayments", icon: BanknotesIcon },
      { href: "/sales/income", label: "nav.income", icon: ArrowDownTrayIcon },
      { href: "/sales/customers", label: "nav.customers", icon: UsersIcon },
    ],
  },
  {
    id: "purchases",
    items: [
      { href: "/purchases/rfqs", label: "nav.rfqs", icon: DocumentMagnifyingGlassIcon },
      { href: "/purchases/orders", label: "nav.purchaseOrders", icon: ClipboardDocumentCheckIcon },
      { href: "/purchases/receipts", label: "nav.receipts", icon: InboxArrowDownIcon },
      { href: "/purchases/bills", label: "nav.bills", icon: ReceiptRefundIcon },
      { href: "/purchases/payments", label: "nav.vendorPayments", icon: BanknotesIcon },
      { href: "/purchases/expenses", label: "nav.expenses", icon: CreditCardIcon },
      { href: "/purchases/vendors", label: "nav.vendors", icon: BuildingStorefrontIcon },
    ],
  },
  {
    id: "inventory",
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
    items: [
      { href: "/accounting/bank", label: "nav.bank", icon: BuildingLibraryIcon },
      { href: "/accounting/credit-cards", label: "nav.creditCards", icon: CreditCardIcon },
      {
        href: "/accounting/credit-card-payments",
        label: "nav.creditCardPayments",
        icon: BanknotesIcon,
      },
      { href: "/accounting/transfers", label: "nav.cashTransfers", icon: ArrowsUpDownIcon },
      { href: "/accounting/journal", label: "nav.journal", icon: QueueListIcon },
      { href: "/accounting/accounts", label: "nav.accounts", icon: BookOpenIcon },
      { href: "/accounting/periods", label: "nav.periods", icon: CalendarDaysIcon },
    ],
  },
  {
    id: "taxAssets",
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

const CREATABLE = new Set([
  "/sales/quotations",
  "/sales/orders",
  "/sales/deliveries",
  "/sales/invoices",
  "/sales/payments",
  "/sales/income",
  "/sales/customers",
  "/purchases/rfqs",
  "/purchases/orders",
  "/purchases/receipts",
  "/purchases/bills",
  "/purchases/payments",
  "/purchases/expenses",
  "/purchases/vendors",
  "/inventory/adjustments",
  "/inventory/transfers",
  "/inventory/warehouses",
  "/accounting/credit-card-payments",
  "/accounting/transfers",
  "/accounting/journal",
  "/accounting/assets",
  "/catalog/items",
  "/catalog/asset-categories",
]);

/** What the menu shows: entries whose page is switched on (`lib/enabled-pages.ts`), no empty groups. */
const enabledItems = (items: NavItem[]) =>
  items
    .filter((item) => isPageEnabled(item.href))
    .map((item) => (CREATABLE.has(item.href) ? { ...item, creatable: true } : item));
export const topNav = enabledItems(allTopNav);
export const reportsNav = enabledItems(allReportsNav);
export const groups: NavGroup[] = allGroups
  .map((group) => ({ ...group, items: enabledItems(group.items) }))
  .filter((group) => group.items.length > 0);
