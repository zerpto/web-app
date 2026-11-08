"use client";

import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { useMyPermissions, usePermissionCatalog } from "@/lib/roles";

/**
 * Which permission module guards which part of the app, one entry per page that has been checked
 * against the real permission catalogue. The first matching prefix wins (keys keep the order they
 * are written in), so list specific paths before general ones. Each entry names candidate modules; the first one that `GET /v1/permissions`
 * really has is used. A page that is not listed is not restricted here (the API still enforces
 * access), so add a line as each page's permission key is confirmed.
 *
 * Viewing needs `<module>.read` (or `.manage`); creating, editing and acting needs
 * `<module>.manage`.
 */
const AREAS: Record<string, readonly string[]> = {
  "/purchases/vendors": ["vendors"],
  "/accounting/accounts": ["accounts"],
  "/sales/income": ["income"],
  "/sales/customers": ["customers"],
  "/purchases/expenses": ["expenses"],
  "/accounting/bank": ["cash"],
  "/accounting/credit-cards": ["cash"],
  "/accounting/credit-card-payments": ["ar"],
  "/accounting/transfers": ["cash"],
  "/accounting/journal": ["journal"],
  "/accounting/periods": ["periods"],
  "/catalog/items": ["items"],
  // Dashboard quick actions: sales documents use `ar`, purchase documents use `ap`.
  "/sales/invoices": ["ar"],
  "/sales/orders": ["ar"],
  "/sales/payments": ["ar"],
  "/purchases/bills": ["ap"],
};

export type AccessLevel = "read" | "manage";

const isUnder = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

/** True for a URL that creates or edits a record: `/…/new` and `/…/[id]/edit`. */
export function isChangePath(path: string) {
  const clean = path.split(/[?#]/)[0].replace(/\/+$/, "");
  return /\/(new|edit)$/.test(clean);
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
    const moduleFor = (path: string) => {
      const clean = path.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
      const area = Object.entries(AREAS).find(([prefix]) => isUnder(clean, prefix));
      return area?.[1].find((m) => keys.has(`${m}.read`) || keys.has(`${m}.manage`));
    };
    return {
      ready,
      /** May the user view (`read`) or change (`manage`) what lives at `path`? */
      can: (level: AccessLevel, path: string) => {
        const area = moduleFor(path);
        if (!area) return true;
        const manage = mine.has(`${area}.manage`);
        return level === "manage" ? manage : manage || mine.has(`${area}.read`);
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
