"use client";

import { PuzzlePieceIcon } from "@heroicons/react/24/outline";
import { useLocale } from "next-intl";
import { createContext, useContext, useMemo } from "react";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import {
  type ExtensionRoute,
  extensionKeyOf,
  extensionRoutes,
  isAppPath,
  isSettingsPath,
  namespaceOf,
  remoteOf,
} from "@/lib/extension-routes";
import { useExtensions } from "@/lib/extensions";
import type { Locale } from "@/i18n/config";
import { menuIcons } from "./menu-icons";
import type { Icon } from "./nav-config";
import { GROUP_IDS, type MenuSection, serverSections, serverSettingsSections } from "./server-menu";

/** How the server menu names a page, for what shows it outside the sidebar (titles, breadcrumbs). */
export type MenuOverride = { title?: string; icon: Icon; groupTitle?: string };

/** An extension's page as titles and breadcrumbs need it. */
export type ExtensionEntry = {
  href: string;
  label: string;
  title: string;
  icon: Icon;
  /** The app's id of the group it sits in (`settings` for a settings page), and the server's name. */
  group?: string;
  groupTitle?: string;
};

/** A page and the permission its menu entry names (`null`: every signed-in user). */
export type PageRule = { route: string; permission: string | null };

type ServerMenu = {
  /** `error` only while there is no menu to show: a failed refetch keeps the cached one. */
  status: "loading" | "error" | "ready";
  /** The sidebar; empty until `ready`. */
  sections: MenuSection[];
  /** The workspace settings menu; empty until `ready`, and when the server lists nothing. */
  settings: MenuSection[];
  overrides: ReadonlyMap<string, MenuOverride>;
  /** The `/new` pages the menu offers a shortcut to. */
  createRoutes: ReadonlySet<string>;
  /** The paths extensions own (`resolveExtensionRoute`). */
  routes: ExtensionRoute[];
  entries: ExtensionEntry[];
  /**
   * What the menus say each page needs: the entries of the user's menu, and those of the enabled
   * extensions' manifests (which also cover entries the server left out for this user). The
   * source of `lib/permissions.ts`' rules.
   */
  rules: PageRule[];
  /** The extension list couldn't be loaded, so no extension page can be resolved. */
  extensionsFailed: boolean;
  retry: () => void;
};

const NONE: ServerMenu = {
  status: "loading",
  sections: [],
  settings: [],
  overrides: new Map(),
  createRoutes: new Set(),
  routes: [],
  entries: [],
  rules: [],
  extensionsFailed: false,
  retry: () => {},
};

const MenuContext = createContext<ServerMenu>(NONE);

/**
 * Loads the menus (`GET /v1/iam/menu`), the source of the app sidebar, the workspace settings menu
 * and everything else that lists the app's pages, and the extensions whose pages the app can load. Both are
 * refetched whenever their cache is reset or invalidated: sign-in, tenant switch, a billing change,
 * enabling or disabling an extension.
 */
export function MenuProvider({ children }: { children: React.ReactNode }) {
  const locale = useLocale() as Locale;
  const { data, isError, refetch } = useApiQuery("/v1/iam/menu", {}, () =>
    sdk.extensions.getMenu(),
  );
  const list = useExtensions();
  const { extensions, isComplete, refetch: refetchExtensions } = list;
  const extensionsFailed = list.isError && extensions.length === 0;
  // Without the extension list the menu still shows the app's own pages.
  const settled = isComplete || list.isError;

  const value = useMemo<ServerMenu>(() => {
    const retry = () => {
      void refetch();
      void refetchExtensions();
    };
    if (!data || !settled) {
      return { ...NONE, status: isError ? "error" : "loading", retry };
    }
    const loadable = new Set(
      extensions.flatMap((item) => (remoteOf(item) ? namespaceOf(item) : [])),
    );
    const sections = serverSections(data, locale, loadable);
    const settings = data.settings ? serverSettingsSections(data.settings, locale, loadable) : [];
    const overrides = new Map<string, MenuOverride>();
    const createRoutes = new Set<string>();
    for (const section of [...sections, ...settings]) {
      const groupTitle = section.type === "group" ? section.title : undefined;
      for (const { href, title, icon, creatable, extension } of section.items) {
        overrides.set(href, { title, icon, groupTitle });
        if (creatable) createRoutes.add(extension?.createHref ?? `${href}/new`);
      }
    }
    const routes = extensionRoutes(data, extensions);
    const entries = routes
      .filter((route) => route.remote && !route.isCreate)
      .map((route) => ({
        href: route.path,
        label: "",
        title: route.label[locale],
        icon: menuIcons[route.icon] ?? PuzzlePieceIcon,
        group:
          route.area === "settings" ? "settings" : route.group ? GROUP_IDS[route.group] : undefined,
        groupTitle: (route.area === "settings" ? data.settings?.groups : data.groups)?.find(
          (group) => group.key === route.group,
        )?.label[locale],
      }));
    const rules: PageRule[] = [];
    const rule = (item: { route: string; permission: string | null }) =>
      rules.push({ route: item.route, permission: item.permission });
    [...data.items, ...data.groups.flatMap((group) => group.items)].forEach(rule);
    [...(data.settings?.items ?? []), ...(data.settings?.groups.flatMap((g) => g.items) ?? [])]
      .filter((item) => isSettingsPath(item.route))
      .forEach(rule);
    for (const extension of extensions) {
      if (!extension.core && extension.enabled !== true) continue;
      const namespace = namespaceOf(extension);
      const frontend = extension.manifest?.frontend;
      for (const item of [...(frontend?.menu ?? []), ...(frontend?.settingsMenu ?? [])]) {
        if (extensionKeyOf(item.key) === namespace && isAppPath(item.route)) rule(item);
      }
    }
    return {
      status: "ready",
      sections,
      settings,
      overrides,
      createRoutes,
      routes,
      entries,
      rules,
      extensionsFailed,
      retry,
    };
  }, [data, isError, refetch, locale, extensions, settled, extensionsFailed, refetchExtensions]);

  return <MenuContext.Provider value={value}>{children}</MenuContext.Provider>;
}

/** The server menu; outside a `MenuProvider` (settings, account) it is empty. */
export function useServerMenu() {
  return useContext(MenuContext);
}
