"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useServerMenu } from "./menu-context";
import { groups, reportsNav, topNav } from "./nav-config";
import { accountNav } from "./account-nav";
import { settingsNav } from "./settings-nav";

/** One step of the trail. A crumb without `href` is not a link: a group, or the current page. */
export type Crumb = { label: string; href?: string };

const OverrideValueContext = createContext<Crumb[] | null>(null);
const OverrideSetterContext = createContext<(crumbs: Crumb[] | null) => void>(() => {});

/** Wraps the app shell so a page below it can replace the URL-derived trail with `useBreadcrumbTrail`. */
export function BreadcrumbsOverrideProvider({ children }: { children: ReactNode }) {
  const [override, setOverride] = useState<Crumb[] | null>(null);
  return (
    <OverrideSetterContext.Provider value={setOverride}>
      <OverrideValueContext.Provider value={override}>{children}</OverrideValueContext.Provider>
    </OverrideSetterContext.Provider>
  );
}

/**
 * A page calls this with its own trail (everything after "Dashboard") when the generic,
 * URL-segment guess is wrong — typically a document nested under a party, where an id in the
 * path should link to its own record instead of showing as a raw segment. An inline array is fine:
 * the trail is only re-registered when its labels or links change. Pass `null` to fall back to the
 * URL guess. Cleared automatically when the page unmounts.
 *
 * `PageHeader`'s `crumbs` prop calls this for a page that renders its header straight away. A page
 * that loads data before it has a header (so the trail would show the raw id meanwhile) calls the
 * hook itself, up front, with a placeholder label.
 */
export function useBreadcrumbTrail(crumbs: Crumb[] | null | undefined) {
  const setOverride = useContext(OverrideSetterContext);
  // `undefined` is "this caller has no opinion" (a `PageHeader` without `crumbs`): leave whatever
  // another caller registered alone. `null` actively clears to the URL guess.
  const signature =
    crumbs === undefined
      ? undefined
      : JSON.stringify(crumbs && crumbs.map((crumb) => [crumb.label, crumb.href]));
  useEffect(() => {
    if (signature === undefined) return;
    const trail = JSON.parse(signature) as [string, string | undefined][] | null;
    setOverride(trail && trail.map(([label, href]) => ({ label, href })));
    return () => setOverride(null);
  }, [signature, setOverride]);
}

/**
 * The raw setter behind `useBreadcrumbTrail`, for a caller that sets the trail imperatively (a
 * federated extension, through `setBreadcrumbs`). The caller clears it (`null`) when it unmounts.
 */
export function useBreadcrumbSetter() {
  return useContext(OverrideSetterContext);
}

const [home] = topNav;

type Entry = {
  href: string;
  /** Message key under `shell`; unused when `title` is set. */
  label: string;
  group?: string;
  /** Names that come from the server (an extension's page), already translated. */
  title?: string;
  groupTitle?: string;
};

export const entries: Entry[] = [
  ...topNav.map((item) => ({ href: item.href, label: item.label })),
  ...groups.flatMap((group) =>
    group.items.map((item) => ({ href: item.href, label: item.label, group: group.id })),
  ),
  ...reportsNav.map((item) => ({ href: item.href, label: item.label })),
  ...settingsNav.map((item) => ({ href: item.href, label: item.label, group: "settings" })),
  ...accountNav.map((item) => ({ href: item.href, label: item.label, group: "account" })),
];

/**
 * Names of menu entries and their groups: the server menu's where it has the entry (so the trail
 * reads as the sidebar does), otherwise the app's own.
 */
export function useEntryLabels() {
  const t = useTranslations("shell");
  const { overrides } = useServerMenu();
  return useMemo(() => {
    const label = (key: string) => t(key as Parameters<typeof t>[0]);
    return {
      name: (entry: Entry) => overrides.get(entry.href)?.title ?? entry.title ?? label(entry.label),
      group: (entry: Entry) =>
        entry.group
          ? (overrides.get(entry.href)?.groupTitle ??
            entry.groupTitle ??
            label(`groups.${entry.group}`))
          : undefined,
    };
  }, [t, overrides]);
}

/** A segment with a digit is an id or a document number, so it is shown as it stands. */
function prettify(segment: string) {
  if (/\d/.test(segment)) return segment;
  return segment.replace(/-/g, " ").replace(/\b\p{Ll}/gu, (c) => c.toUpperCase());
}

/**
 * The trail to the page being shown, from the menu entry whose link is the longest match for the
 * URL (as `useNavIcon`), so `/purchases/receipts/new` reads Dashboard › Purchases › Goods receipts ›
 * New. A page with no menu entry falls back to its URL segments. Empty on the home page itself.
 */
export function useBreadcrumbs(): Crumb[] {
  const pathname = usePathname();
  const t = useTranslations("shell");
  const tc = useTranslations("common");
  const override = useContext(OverrideValueContext);
  const labels = useEntryLabels();
  const { entries: extensionEntries } = useServerMenu();

  return useMemo(() => {
    if (pathname === home.href) return [];
    const label = (key: string) => t(key as Parameters<typeof t>[0]);

    const crumbs: Crumb[] = [{ label: label(home.label), href: home.href }];

    if (override) {
      crumbs.push(...override.map((crumb) => ({ ...crumb })));
      delete crumbs[crumbs.length - 1].href;
      return crumbs;
    }

    let best: Entry | undefined;
    // The app's own come first, so they win a tie.
    for (const entry of [...entries, ...extensionEntries]) {
      if (entry.href === home.href) continue;
      const matches = pathname === entry.href || pathname.startsWith(`${entry.href}/`);
      if (matches && (!best || entry.href.length > best.href.length)) best = entry;
    }

    let rest: string[];
    if (best) {
      const group = labels.group(best);
      if (group) crumbs.push({ label: group });
      crumbs.push({ label: labels.name(best), href: best.href });
      rest = pathname.slice(best.href.length).split("/").filter(Boolean);
    } else {
      rest = pathname.split("/").filter(Boolean);
    }

    for (const segment of rest) {
      const text =
        segment === "new" ? tc("new") : segment === "edit" ? tc("edit") : prettify(segment);
      crumbs.push({ label: text });
    }

    // The page being shown is where the user already is, so it never links anywhere.
    delete crumbs[crumbs.length - 1].href;
    return crumbs;
  }, [pathname, t, tc, override, labels, extensionEntries]);
}
