/**
 * Which app pages are switched on. A page that is off has no menu entry and its URL shows the
 * not-found page; its code stays in the repo, so turning it back on is one line here.
 * Auth pages (`(auth)`) are always on, and so is anything outside `(app)` and `(settings)`.
 */

/** A path (and everything below it) that is on. Matches whole segments: `/a/b` is not `/a/bc`. */
const ENABLED: readonly string[] = [
  "/dashboard",
  "/reports",
  "/settings",
  "/account",
  // Sales
  "/sales/income",
  "/sales/customers",
  // Purchases
  "/purchases/expenses",
  "/purchases/vendors",
  // Accounting
  "/accounting/bank",
  "/accounting/credit-cards",
  "/accounting/credit-card-payments",
  "/accounting/transfers",
  "/accounting/journal",
  "/accounting/accounts",
  "/accounting/periods",
  // Catalog
  "/catalog/items",
];

/**
 * Pages under an enabled path that belong to a page that is off: the documents opened from inside a
 * customer or a vendor (their tabs link to sales orders, bills and so on).
 */
const DISABLED: readonly RegExp[] = [
  // Workspace settings that are off (workspace, team, roles and billing stay on).
  /^\/settings\/(approvals|api-keys|webhooks|tax|usage|notifications)(\/|$)/,
  /^\/sales\/customers\/[^/]+\/(orders|deliveries|invoices|payments)(\/|$)/,
  /^\/purchases\/vendors\/[^/]+\/(orders|receipts|receipts-x|bills|payments)(\/|$)/,
];

const isUnder = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

/** True when the page at `path` (an app URL path, no query) is on. Paths outside the app are on. */
export function isPageEnabled(path: string) {
  const pathname = path.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (DISABLED.some((pattern) => pattern.test(pathname))) return false;
  if (ENABLED.some((base) => isUnder(pathname, base))) return true;
  return !APP_ROOTS.some((root) => isUnder(pathname, root));
}

/** The URL areas that are gated: everything else (login, register, `/`) is always reachable. */
const APP_ROOTS = [
  "/sales",
  "/purchases",
  "/inventory",
  "/accounting",
  "/catalog",
  "/approvals",
  "/playground",
  "/dashboard",
  "/reports",
  "/settings",
  "/account",
];
