import type { ListFilters, ListPath, ListRow } from "@/lib/api/use-cursor-list";

/** Columns of the feature map, left to right in the order work usually happens. */
export const LANES = [
  "setup",
  "sales",
  "purchases",
  "inventory",
  "taxAssets",
  "accounting",
  "reports",
] as const;
export type Lane = (typeof LANES)[number];

/**
 * What a node shows under its name:
 * - `setup`: a prerequisite; warns while the list is empty.
 * - `todo`: work waiting (drafts to post, bills to pay…); calm when the list is empty.
 * - `pkp` / `approvals`: special cases with their own queries.
 */
export type NodeStatus =
  | {
      kind: "setup" | "todo";
      path: ListPath;
      filters?: Record<string, string | boolean>;
      /** Client-side filter, for statuses the API can't filter on. */
      where?: (row: never) => boolean;
    }
  | { kind: "pkp" }
  | { kind: "approvals" };

export type FeatureNodeDef = {
  id: string;
  lane: Lane;
  row: number;
  href: string;
  /** Full message key of the node name (reuses the sidebar and report names). */
  label: string;
  icon: string;
  status?: NodeStatus;
};

const list = <P extends ListPath>(
  kind: "setup" | "todo",
  path: P,
  filters?: ListFilters<P>,
  where?: (row: ListRow<P>) => boolean,
): NodeStatus => ({
  kind,
  path,
  filters: filters as Record<string, string | boolean> | undefined,
  where: where as ((row: never) => boolean) | undefined,
});

export const FEATURE_NODES: FeatureNodeDef[] = [
  // Setup: what must exist before documents can use it.
  {
    id: "accounts",
    lane: "setup",
    row: 0,
    href: "/accounting/accounts",
    label: "shell.nav.accounts",
    icon: "book",
    status: list("setup", "/v1/accounts"),
  },
  {
    id: "taxRates",
    lane: "setup",
    row: 1,
    href: "/catalog/tax-rates",
    label: "shell.nav.taxRates",
    icon: "percent",
    status: list("setup", "/v1/tax-rates", { status: "active" }),
  },
  {
    id: "taxProfile",
    lane: "setup",
    row: 2,
    href: "/settings/tax",
    label: "shell.nav.taxProfile",
    icon: "id",
    status: { kind: "pkp" },
  },
  {
    id: "items",
    lane: "setup",
    row: 3,
    href: "/inventory/items",
    label: "shell.nav.items",
    icon: "cube",
    status: list("setup", "/v1/items", { status: "active" }),
  },
  {
    id: "warehouses",
    lane: "setup",
    row: 4,
    href: "/inventory/warehouses",
    label: "shell.nav.warehouses",
    icon: "home",
    status: list("setup", "/v1/inventory/warehouses", { status: "active" }),
  },
  {
    id: "customers",
    lane: "setup",
    row: 5,
    href: "/sales/customers",
    label: "shell.nav.customers",
    icon: "users",
    status: list("setup", "/v1/customers", { status: "active" }),
  },
  {
    id: "vendors",
    lane: "setup",
    row: 6,
    href: "/purchases/vendors",
    label: "shell.nav.vendors",
    icon: "store",
    status: list("setup", "/v1/vendors", { status: "active" }),
  },
  {
    id: "approvalRules",
    lane: "setup",
    row: 7,
    href: "/settings/approvals",
    label: "shell.nav.approvalRules",
    icon: "scale",
  },
  {
    id: "assetCategories",
    lane: "setup",
    row: 8,
    href: "/catalog/asset-categories",
    label: "shell.nav.assetCategories",
    icon: "grid",
    status: list("setup", "/v1/assets/categories", { status: "active" }),
  },

  // Sales: order to cash.
  {
    id: "quotations",
    lane: "sales",
    row: 0,
    href: "/sales/quotations",
    label: "shell.nav.quotations",
    icon: "clipboard",
    status: list("todo", "/v1/sales/quotations", { status: "sent" }),
  },
  {
    id: "salesOrders",
    lane: "sales",
    row: 1,
    href: "/sales/orders",
    label: "featureMap.names.salesOrders",
    icon: "check",
    status: list("todo", "/v1/sales/orders", { status: "confirmed" }),
  },
  {
    id: "deliveries",
    lane: "sales",
    row: 2,
    href: "/sales/deliveries",
    label: "shell.nav.deliveries",
    icon: "truck",
    status: list("todo", "/v1/sales/deliveries", { status: "draft" }),
  },
  {
    id: "arInvoices",
    lane: "sales",
    row: 3,
    href: "/sales/invoices",
    label: "featureMap.names.arInvoices",
    icon: "doc",
    status: list("todo", "/v1/ar/invoices", { status: "posted" }),
  },
  {
    id: "arPayments",
    lane: "sales",
    row: 4,
    href: "/sales/payments",
    label: "featureMap.names.arPayments",
    icon: "cash",
  },

  // Purchases: procure to pay.
  {
    id: "purchaseOrders",
    lane: "purchases",
    row: 0,
    href: "/purchases/orders",
    label: "featureMap.names.purchaseOrders",
    icon: "check",
    status: list("todo", "/v1/purchasing/orders", { status: "approved" }),
  },
  {
    id: "approvals",
    lane: "purchases",
    row: 1,
    href: "/approvals",
    label: "shell.nav.approvals",
    icon: "badge",
    status: { kind: "approvals" },
  },
  {
    id: "receipts",
    lane: "purchases",
    row: 2,
    href: "/purchases/receipts",
    label: "shell.nav.receipts",
    icon: "inbox",
    status: list("todo", "/v1/purchasing/receipts", { status: "draft" }),
  },
  {
    id: "bills",
    lane: "purchases",
    row: 3,
    href: "/purchases/bills",
    label: "shell.nav.bills",
    icon: "receipt",
    status: list("todo", "/v1/ap/invoices", { status: "posted" }),
  },
  {
    id: "apPayments",
    lane: "purchases",
    row: 4,
    href: "/purchases/payments",
    label: "featureMap.names.apPayments",
    icon: "cash",
  },

  // Inventory: stock follows receipts, deliveries and counts.
  {
    id: "adjustments",
    lane: "inventory",
    row: 0,
    href: "/inventory/adjustments",
    label: "shell.nav.adjustments",
    icon: "sliders",
    status: list("todo", "/v1/inventory/adjustments", { status: "draft" }),
  },
  {
    id: "transfers",
    lane: "inventory",
    row: 1,
    href: "/inventory/transfers",
    label: "shell.nav.transfers",
    icon: "arrows",
    status: list("todo", "/v1/inventory/transfers", { status: "draft" }),
  },
  {
    id: "movements",
    lane: "inventory",
    row: 2,
    href: "/inventory/movements",
    label: "shell.nav.movements",
    icon: "switch",
  },
  {
    id: "stock",
    lane: "inventory",
    row: 3,
    href: "/inventory/stock",
    label: "shell.nav.stock",
    icon: "cubes",
  },

  // Tax and fixed assets.
  {
    id: "taxInvoices",
    lane: "taxAssets",
    row: 0,
    href: "/accounting/tax-invoices",
    label: "shell.nav.taxInvoices",
    icon: "doccheck",
    status: list("todo", "/v1/tax/invoices", { status: "pending" }),
  },
  {
    id: "withholdings",
    lane: "taxAssets",
    row: 1,
    href: "/accounting/withholdings",
    label: "shell.nav.withholdings",
    icon: "percent",
  },
  {
    id: "assets",
    lane: "taxAssets",
    row: 2,
    href: "/accounting/assets",
    label: "shell.nav.fixedAssets",
    icon: "archive",
    status: list("setup", "/v1/assets", { status: "active" }),
  },
  {
    id: "depreciation",
    lane: "taxAssets",
    row: 3,
    href: "/accounting/depreciation",
    label: "shell.nav.depreciation",
    icon: "down",
  },

  // Accounting: everything posts to the ledger.
  {
    id: "bank",
    lane: "accounting",
    row: 0,
    href: "/accounting/bank",
    label: "featureMap.names.bank",
    icon: "bank",
    status: list("setup", "/v1/cash/accounts"),
  },
  {
    id: "journal",
    lane: "accounting",
    row: 1,
    href: "/accounting/journal",
    label: "shell.nav.journal",
    icon: "list",
  },
  {
    id: "periods",
    lane: "accounting",
    row: 2,
    href: "/accounting/periods",
    label: "shell.nav.periods",
    icon: "calendar",
    status: list("todo", "/v1/gl/periods", undefined, (period) => period.status === "open"),
  },

  // Reports.
  {
    id: "trialBalance",
    lane: "reports",
    row: 0,
    href: "/reports/trial-balance",
    label: "reports.names.trialBalance",
    icon: "table",
  },
  {
    id: "profitAndLoss",
    lane: "reports",
    row: 1,
    href: "/reports/profit-and-loss",
    label: "reports.names.profitAndLoss",
    icon: "trend",
  },
  {
    id: "balanceSheet",
    lane: "reports",
    row: 2,
    href: "/reports/balance-sheet",
    label: "reports.names.balanceSheet",
    icon: "scale",
  },
  {
    id: "arAging",
    lane: "reports",
    row: 3,
    href: "/reports/ar-aging",
    label: "reports.names.arAging",
    icon: "cash",
  },
  {
    id: "apAging",
    lane: "reports",
    row: 4,
    href: "/reports/ap-aging",
    label: "reports.names.apAging",
    icon: "calendar",
  },
  {
    id: "inventoryValuation",
    lane: "reports",
    row: 5,
    href: "/reports/inventory-valuation",
    label: "reports.names.inventoryValuation",
    icon: "cube",
  },
  {
    id: "ppn",
    lane: "reports",
    row: 6,
    href: "/reports/ppn",
    label: "reports.names.ppn",
    icon: "percent",
  },
  {
    id: "assetRegister",
    lane: "reports",
    row: 7,
    href: "/reports/asset-register",
    label: "reports.names.assetRegister",
    icon: "archive",
  },
];

/** `requires`: a setup prerequisite (dashed). `flow`: one document leads to the next (solid). */
export type EdgeKind = "requires" | "flow";

export const FEATURE_EDGES: [string, string, EdgeKind][] = [
  // prerequisites
  ["accounts", "taxRates", "requires"],
  ["accounts", "items", "requires"],
  ["taxRates", "items", "requires"],
  ["accounts", "assetCategories", "requires"],
  ["accounts", "bank", "requires"],
  ["items", "quotations", "requires"],
  ["customers", "quotations", "requires"],
  ["items", "purchaseOrders", "requires"],
  ["vendors", "purchaseOrders", "requires"],
  ["warehouses", "receipts", "requires"],
  ["warehouses", "deliveries", "requires"],
  ["warehouses", "adjustments", "requires"],
  ["approvalRules", "approvals", "requires"],
  ["taxProfile", "taxInvoices", "requires"],
  ["taxRates", "withholdings", "requires"],
  ["assetCategories", "assets", "requires"],
  // order to cash
  ["quotations", "salesOrders", "flow"],
  ["salesOrders", "deliveries", "flow"],
  ["deliveries", "arInvoices", "flow"],
  ["arInvoices", "arPayments", "flow"],
  ["arInvoices", "taxInvoices", "flow"],
  ["arInvoices", "arAging", "flow"],
  // procure to pay
  ["purchaseOrders", "approvals", "flow"],
  ["approvals", "receipts", "flow"],
  ["receipts", "bills", "flow"],
  ["bills", "apPayments", "flow"],
  ["bills", "withholdings", "flow"],
  ["bills", "assets", "flow"],
  ["bills", "apAging", "flow"],
  // stock
  ["receipts", "movements", "flow"],
  ["deliveries", "movements", "flow"],
  ["adjustments", "movements", "flow"],
  ["transfers", "movements", "flow"],
  ["movements", "stock", "flow"],
  ["stock", "inventoryValuation", "flow"],
  // tax and assets
  ["taxInvoices", "ppn", "flow"],
  ["assets", "depreciation", "flow"],
  ["assets", "assetRegister", "flow"],
  // ledger
  ["arInvoices", "journal", "flow"],
  ["arPayments", "bank", "flow"],
  ["bills", "journal", "flow"],
  ["apPayments", "bank", "flow"],
  ["deliveries", "journal", "flow"],
  ["withholdings", "journal", "flow"],
  ["depreciation", "journal", "flow"],
  ["bank", "journal", "flow"],
  ["journal", "periods", "flow"],
  ["journal", "trialBalance", "flow"],
  ["journal", "profitAndLoss", "flow"],
  ["journal", "balanceSheet", "flow"],
];

/** The nodes a given node depends on (`up`) and feeds (`down`), each including itself. */
export function relatedNodes(id: string) {
  const walk = (start: string, forward: boolean) => {
    const seen = new Set([start]);
    const queue = [start];
    while (queue.length) {
      const current = queue.shift()!;
      for (const [source, target] of FEATURE_EDGES) {
        const next = forward
          ? source === current
            ? target
            : null
          : target === current
            ? source
            : null;
        if (next && !seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    return seen;
  };
  return { up: walk(id, false), down: walk(id, true) };
}
