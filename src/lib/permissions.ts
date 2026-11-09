"use client";

import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { useMyPermissions, usePermissionCatalog } from "@/lib/roles";

/**
 * Which permission module guards which part of the app, one entry per page that has been checked
 * against the real permission catalogue. The first matching prefix wins (keys keep the order they
 * are written in), so list specific paths before general ones. Each entry names candidate modules; the first one that
 * `GET /v1/permissions` really has is used. A page that is not listed is not restricted here (the API still enforces
 * access), so add a line as each page's permission key is confirmed.
 *
 * Viewing needs `<module>.read` (or `.manage`); creating, editing and acting needs
 * `<module>.manage`.
 */
type Modules = readonly string[];
/**
 * Usually one list of candidate modules. A page whose view and change permissions live in
 * different modules, or has no view restriction (workspace settings: anyone views, only
 * `tenant.manage` changes), gives `{ read, manage }`; an empty list leaves that level open.
 */
type Rule = Modules | { read: Modules; manage: Modules };

const AREAS: Record<string, Rule> = {
  "/purchases/vendors": ["vendors"],
  "/accounting/accounts": ["accounts"],
  "/sales/income": ["income"],
  "/sales/customers": ["customers"],
  "/purchases/expenses": ["expenses"],
  "/accounting/bank": ["cashes"],
  "/accounting/credit-cards": ["credit-cards"],
  "/accounting/credit-card-payments": ["credit-cards.payments"],
  "/accounting/transfers": ["account.transfers"],
  "/accounting/journal": ["journal"],
  "/accounting/periods": ["periods"],
  "/catalog/items": ["items"],
  "/settings/team": ["users"],
  "/settings/roles": ["roles"],
  "/settings/billing": ["billing"],
  // Everyone may view the workspace; only `tenant.manage` may change it.
  "/settings/workspace": { read: [], manage: ["tenant"] },
  // Dashboard quick actions: sales documents use `ar`, purchase documents use `ap`.
  "/sales/invoices": ["ar"],
  "/sales/orders": ["ar"],
  "/sales/payments": ["ar"],
  "/purchases/bills": ["ap"],
};

export type AccessLevel = "read" | "manage";

const isUnder = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

/**
 * True for a URL that creates or edits a record: `/…/new`, `/…/[id]/edit`, `/…/[id]/permissions`,
 * and the plan picker (`/settings/billing/plans`), which only exists to change the subscription.
 */
export function isChangePath(path: string) {
  const clean = path.split(/[?#]/)[0].replace(/\/+$/, "");
  return /\/(new|edit|permissions)$/.test(clean) || clean.endsWith("/settings/billing/plans");
}

/**
 * What the signed-in user may do, from `data.permissions` of `GET /v1/auth/me` (wildcards such as
 * `*` or `account.*` included). `enabled` is false for links that never need it, so public pages
 * don't call the API.
 */
export function useAccess(enabled = true) {
  const mine = useMyPermissions(enabled);
  const catalog = usePermissionCatalog(enabled);
  const keys = useMemo(() => new Set(catalog.permissions.map((p) => p.key)), [catalog.permissions]);
  const ready = mine.ready && !catalog.isPending;

  return useMemo(() => {
    // The first candidate module that the permission catalogue really has.
    const pick = (candidates: Modules) =>
      candidates.find((m) => keys.has(`${m}.read`) || keys.has(`${m}.manage`));
    const ruleFor = (path: string) => {
      const clean = path.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
      return Object.entries(AREAS).find(([prefix]) => isUnder(clean, prefix))?.[1];
    };
    return {
      ready,
      /** May the user view (`read`) or change (`manage`) what lives at `path`? */
      can: (level: AccessLevel, path: string) => {
        const rule = ruleFor(path);
        if (!rule) return true;
        const { read, manage } = Array.isArray(rule)
          ? { read: rule, manage: rule }
          : (rule as { read: Modules; manage: Modules });

        const changeModule = pick(manage);
        const viewModule = pick(read);
        // A module the catalogue doesn't have leaves that level unrestricted.
        const mayChange = changeModule ? mine.has(`${changeModule}.manage`) : true;
        if (level === "manage") return mayChange;
        if (!viewModule) return true;
        // Whoever may change a page may also view it.
        return mayChange || mine.has(`${viewModule}.manage`) || mine.has(`${viewModule}.read`);
      },
    };
  }, [ready, keys, mine]);
}

/** Can the user change things on the current page? False until their permissions have loaded. */
export function useCanManage() {
  const path = usePathname();
  const access = useAccess();
  return access.ready && access.can("manage", path);
}
