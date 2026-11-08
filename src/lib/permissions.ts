"use client";

import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { useMyPermissions, usePermissionCatalog } from "@/lib/roles";

/**
 * Which permission module guards which part of the app. The first matching prefix wins, so list
 * specific paths before general ones. Each entry names candidate modules; the first one the
 * permission catalogue (`GET /v1/permissions`) really has is used. A page whose modules are not in
 * the catalogue, or that isn't listed, is not restricted here (the API still enforces access).
 *
 * Viewing needs `<module>.read` (or `.manage`); creating, editing and acting needs
 * `<module>.manage`.
 */
const AREAS: readonly (readonly [prefix: string, modules: readonly string[]])[] = [
  ["/sales/income", ["income", "ar"]],
  ["/sales", ["ar"]],
  ["/purchases/expenses", ["expenses", "ap"]],
  ["/purchases", ["ap"]],
  ["/accounting/bank", ["bank"]],
  ["/accounting/credit-card", ["cash", "bank"]],
  ["/accounting/transfers", ["cash", "bank"]],
  ["/accounting/journal", ["journal", "accounts"]],
  ["/accounting/periods", ["periods", "accounts"]],
  ["/accounting/assets", ["assets"]],
  ["/accounting", ["accounts"]],
  ["/catalog", ["items", "catalog", "inventory"]],
  ["/inventory", ["inventory", "stock"]],
  ["/assets", ["assets"]],
  ["/reports", ["reports"]],
  ["/approvals", ["approvals"]],
  ["/settings/billing", ["billing"]],
  ["/settings/roles", ["roles"]],
  ["/settings/team", ["users", "team"]],
  ["/settings/workspace", ["tenant", "workspace"]],
  ["/settings/approvals", ["approvals"]],
  ["/settings/api-keys", ["api_keys", "apikeys"]],
  ["/settings/webhooks", ["webhooks"]],
  ["/settings/tax", ["tax"]],
];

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
      const area = AREAS.find(([prefix]) => isUnder(clean, prefix));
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
