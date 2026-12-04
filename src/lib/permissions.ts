"use client";

import { usePathname } from "next/navigation";
import { createContext, createElement, useContext, useMemo } from "react";
import { useServerMenu } from "@/components/app/menu-context";
import { useMyPermissions, usePermissionCatalog } from "@/lib/roles";

/**
 * Who may open and change which page (CLAUDE.md rule 16).
 *
 * `web.app` does not know non-core extensions, so it keeps no list of their pages. A page's rule is
 * what the menus say: every entry of `GET /v1/iam/menu` (sidebar and settings), and of the enabled
 * extensions' manifests, names its `route` and `permission`, and the entry whose route is the
 * longest prefix of the URL rules that page and everything below it (`/…/[id]`, `/…/new`).
 *
 * - Viewing needs the entry's permission. Creating, editing and acting (`isChangePath`, `can("manage")`)
 *   need the same key with its last part `.read` changed to `.manage`, when the permission catalogue
 *   (`GET /v1/iam/permissions`) has that key; otherwise that level stays open here. Whoever may
 *   manage a page may also view it.
 * - A page is locked (the plan lacks it: the page offers the trial, the menu shows a lock) when the
 *   catalogue marks the key to view it `locked`.
 * - A read-only member (`access: read_only` on `/auth/me`) may change nothing, anywhere.
 * - A page no entry names is not restricted here: the API enforces access.
 *
 * `AREAS` below is only for the core pages, whose keys this app may know. They take precedence over
 * the menus, which is how everyone can view Workspace and Extensions although the menu lists them
 * for those who may change them. Add nothing for a non-core page.
 */
type Rule = {
  /** Needed to view the page; `null` leaves viewing open. */
  read: string | null;
  /** Needed to change things on it; `null` leaves that open. */
  manage: string | null;
};

const AREAS: Record<string, Rule> = {
  // Everyone may view the workspace; only `tenant.manage` may change it.
  "/settings/workspace": { read: null, manage: "zerpto.iam.tenant.manage" },
  "/settings/team": { read: "zerpto.iam.users.read", manage: "zerpto.iam.users.manage" },
  "/settings/roles": { read: "zerpto.iam.roles.read", manage: "zerpto.iam.roles.manage" },
  // Everyone may view the extensions; only `extensions.manage` may enable or disable them.
  "/settings/extensions": { read: null, manage: "zerpto.iam.extensions.manage" },
  "/settings/billing": {
    read: "zerpto.billing.subscription.read",
    manage: "zerpto.billing.subscription.manage",
  },
};

export type AccessLevel = "read" | "manage";

const isUnder = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

/** True for a URL that creates or edits a record: `/…/new`, `/…/[id]/edit`, `/…/[id]/permissions`. */
export function isChangePath(path: string) {
  const clean = path.split(/[?#]/)[0].replace(/\/+$/, "");
  return /\/(new|edit|permissions)$/.test(clean);
}

export type Access = {
  /** False until `/auth/me`, the permission catalogue and the menus have loaded. */
  ready: boolean;
  /** May the user view (`read`) or change (`manage`) what lives at `path`? */
  can: (level: AccessLevel, path: string) => boolean;
  /**
   * Is the page at `path` a paid feature the tenant's plan doesn't include (free plan or overdue)?
   * Then `can` is false for it, but the menu still shows it, with a lock, and the page offers the
   * trial or a subscription instead of a 403.
   */
  locked: (path: string) => boolean;
  /*
   * By permission key rather than path, for extension pages, whose menu entry names the key.
   */
  /** Does the user hold this permission (wildcards included)? */
  has: (key: string) => boolean;
  /** Is this permission left out of the tenant's plan? */
  permissionLocked: (key: string) => boolean;
  /** Free plan or overdue and not the owner: every change is refused. */
  readOnly: boolean;
  /** The catalogue's keys the user can use now, wildcards expanded. */
  granted: string[];
};

/** Outside a signed-in shell (sign-in pages) nothing is restricted. */
const OPEN: Access = {
  ready: true,
  can: () => true,
  locked: () => false,
  has: () => true,
  permissionLocked: () => false,
  readOnly: false,
  granted: [],
};

const AccessContext = createContext<Access | null>(null);

/**
 * Works out what the signed-in user may do, once, from `data.permissions` of `GET /v1/auth/me`
 * (wildcards such as `*` or `account.*` included) and the catalogue. Answers are cached per path
 * until either query changes, so the many links and row menus on a page cost a lookup each.
 */
function useComputedAccess(): Access {
  const mine = useMyPermissions();
  const catalog = usePermissionCatalog();
  const menu = useServerMenu();
  const { permissions } = catalog;
  const keys = useMemo(() => new Set(permissions.map((p) => p.key)), [permissions]);
  // A menu that failed to load leaves the pages it would have ruled open (the API still enforces).
  const ready = mine.ready && !catalog.isPending && menu.status !== "loading";
  const { rules } = menu;

  return useMemo(() => {
    const clean = (path: string) => path.split(/[?#]/)[0].replace(/\/+$/, "") || "/";

    // What each menu entry names, as view and change keys. An entry that needs a `.manage` key is
    // for people who may change the page, who may also view it.
    const fromMenu = new Map<string, Rule>();
    for (const { route, permission } of rules) {
      const path = clean(route);
      if (!permission || fromMenu.has(path)) continue;
      const manage = permission.endsWith(".read")
        ? permission.replace(/\.read$/, ".manage")
        : permission;
      fromMenu.set(path, { read: permission, manage: keys.has(manage) ? manage : null });
    }
    // Core pages first: the longest prefix wins, and a core page beats a menu entry of the same route.
    const core = Object.entries(AREAS).map(([path, rule]): [string, Rule] => [
      path,
      {
        read: rule.read && keys.has(rule.read) ? rule.read : null,
        manage: rule.manage && keys.has(rule.manage) ? rule.manage : null,
      },
    ]);
    const ordered = [...core, ...fromMenu].sort((a, b) => b[0].length - a[0].length);
    const ruleFor = (path: string) => ordered.find(([prefix]) => isUnder(path, prefix))?.[1];

    const lockedKeys = new Set(permissions.filter((p) => p.locked).map((p) => p.key));
    // Locked when the plan leaves out the key that views the page.
    const isLocked = (path: string) => {
      const read = ruleFor(path)?.read;
      return Boolean(read && lockedKeys.has(read));
    };

    const decide = (level: AccessLevel, path: string) => {
      // Free plan or overdue, not the owner: the API refuses every change.
      if (level === "manage" && mine.readOnly) return false;
      const rule = ruleFor(path);
      if (!rule) return true;
      if (isLocked(path)) return false;
      const mayChange = rule.manage ? mine.has(rule.manage) : true;
      if (level === "manage") return mayChange;
      if (!rule.read) return true;
      // Whoever may change a page may also view it.
      return mayChange || mine.has(rule.read);
    };

    const answers = new Map<string, boolean>();
    const cached = (key: string, compute: () => boolean) => {
      let answer = answers.get(key);
      if (answer === undefined) {
        answer = compute();
        answers.set(key, answer);
      }
      return answer;
    };
    const granted = permissions
      .filter((p) => !p.locked && mine.has(p.key) && (!mine.readOnly || p.kind === "read"))
      .map((p) => p.key);
    return {
      ready,
      can: (level, path) => cached(`${level} ${clean(path)}`, () => decide(level, clean(path))),
      locked: (path) => ready && cached(`locked ${clean(path)}`, () => isLocked(clean(path))),
      has: mine.has,
      permissionLocked: (key) => ready && lockedKeys.has(key),
      readOnly: mine.readOnly,
      granted,
    };
  }, [ready, keys, mine, permissions, rules]);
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
