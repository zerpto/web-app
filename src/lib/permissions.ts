"use client";

import { usePathname } from "next/navigation";
import { createContext, createElement, useContext, useMemo } from "react";
import { useMyPermissions, usePermissionCatalog } from "@/lib/roles";

/**
 * Which permission module guards which part of the app, one entry per page that has been checked
 * against the real permission catalogue. The first matching prefix wins (keys keep the order they
 * are written in), so list specific paths before general ones. Each entry names candidate modules; the first one that
 * `GET /v1/permissions` really has is used. A page that is not listed is not restricted here (the API still enforces
 * access), so add a line as each page's permission key is confirmed.
 *
 * Viewing needs `<module>.read` (or `.manage`); creating, editing and acting needs
 * `<module>.manage`. A read-only member (`access: read_only` on `/auth/me`, while the tenant is on
 * the free plan or overdue) may change nothing, anywhere.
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

/** True for a URL that creates or edits a record: `/…/new`, `/…/[id]/edit`, `/…/[id]/permissions`. */
export function isChangePath(path: string) {
  const clean = path.split(/[?#]/)[0].replace(/\/+$/, "");
  return /\/(new|edit|permissions)$/.test(clean);
}

export type Access = {
  /** False until `/auth/me` and the permission catalogue have loaded. */
  ready: boolean;
  /** May the user view (`read`) or change (`manage`) what lives at `path`? */
  can: (level: AccessLevel, path: string) => boolean;
};

/** Outside a signed-in shell (sign-in pages) nothing is restricted. */
const OPEN: Access = { ready: true, can: () => true };

const AccessContext = createContext<Access | null>(null);

/**
 * Works out what the signed-in user may do, once, from `data.permissions` of `GET /v1/auth/me`
 * (wildcards such as `*` or `account.*` included) and the catalogue. Answers are cached per path
 * until either query changes, so the many links and row menus on a page cost a lookup each.
 */
function useComputedAccess(): Access {
  const mine = useMyPermissions();
  const catalog = usePermissionCatalog();
  const keys = useMemo(() => new Set(catalog.permissions.map((p) => p.key)), [catalog.permissions]);
  const ready = mine.ready && !catalog.isPending;

  return useMemo(() => {
    // The first candidate module that the permission catalogue really has.
    const pick = (candidates: Modules) =>
      candidates.find((m) => keys.has(`${m}.read`) || keys.has(`${m}.manage`));
    const ruleFor = (clean: string) =>
      Object.entries(AREAS).find(([prefix]) => isUnder(clean, prefix))?.[1];

    const decide = (level: AccessLevel, clean: string) => {
      // Free plan or overdue, not the owner: the API refuses every change.
      if (level === "manage" && mine.readOnly) return false;
      const rule = ruleFor(clean);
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
    };

    const answers = new Map<string, boolean>();
    return {
      ready,
      can: (level, path) => {
        const clean = path.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
        const key = `${level} ${clean}`;
        let answer = answers.get(key);
        if (answer === undefined) {
          answer = decide(level, clean);
          answers.set(key, answer);
        }
        return answer;
      },
    };
  }, [ready, keys, mine]);
}

/**
 * Computes the user's access once for everything inside it. Mounted by the signed-in shells
 * (`AppShell`, `SettingsShell`) inside `RequireSession`, so it only calls the API with a session.
 */
export function PermissionsProvider({ children }: { children: React.ReactNode }) {
  const access = useComputedAccess();
  return createElement(AccessContext.Provider, { value: access }, children);
}

/** What the signed-in user may do (see `PermissionsProvider`); reading it costs no API call. */
export function useAccess(): Access {
  return useContext(AccessContext) ?? OPEN;
}

/** Can the user change things on the current page? False until their permissions have loaded. */
export function useCanManage() {
  const path = usePathname();
  const access = useAccess();
  return access.ready && access.can("manage", path);
}
