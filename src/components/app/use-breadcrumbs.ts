"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { groups, reportsNav, topNav } from "./nav-config";
import { settingsNav } from "./settings-nav";

/** One step of the trail. A crumb without `href` is not a link: a group, or the current page. */
export type Crumb = { label: string; href?: string };

const [home] = topNav;

const entries: { href: string; label: string; group?: string }[] = [
  ...topNav.map((item) => ({ href: item.href, label: item.label })),
  ...groups.flatMap((group) =>
    group.items.map((item) => ({ href: item.href, label: item.label, group: group.id })),
  ),
  ...reportsNav.map((item) => ({ href: item.href, label: item.label })),
  ...settingsNav.map((item) => ({ href: item.href, label: item.label, group: "settings" })),
];

/** A segment with a digit is an id or a document number, so it is shown as it stands. */
function prettify(segment: string) {
  if (/\d/.test(segment)) return segment;
  return segment.replace(/-/g, " ").replace(/\b\p{Ll}/gu, (c) => c.toUpperCase());
}

/**
 * The trail to the page being shown, from the menu entry whose link is the longest match for the
 * URL (as `useNavIcon`), so `/purchases/orders/new` reads Dashboard › Purchases › Purchase orders ›
 * New. A page with no menu entry falls back to its URL segments. Empty on the home page itself.
 */
export function useBreadcrumbs(): Crumb[] {
  const pathname = usePathname();
  const t = useTranslations("shell");
  const tc = useTranslations("common");

  return useMemo(() => {
    if (pathname === home.href) return [];
    const label = (key: string) => t(key as Parameters<typeof t>[0]);

    const crumbs: Crumb[] = [{ label: label(home.label), href: home.href }];

    let best: (typeof entries)[number] | undefined;
    for (const entry of entries) {
      if (entry.href === home.href) continue;
      const matches = pathname === entry.href || pathname.startsWith(`${entry.href}/`);
      if (matches && (!best || entry.href.length > best.href.length)) best = entry;
    }

    let rest: string[];
    if (best) {
      if (best.group) crumbs.push({ label: label(`groups.${best.group}`) });
      crumbs.push({ label: label(best.label), href: best.href });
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
  }, [pathname, t, tc]);
}
