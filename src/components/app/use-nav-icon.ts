"use client";

import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { type Icon, groups, reportsNav, topNav } from "./nav-config";
import { accountNav } from "./account-nav";
import { useServerMenu } from "./menu-context";
import { settingsNav } from "./settings-nav";

const entries: { href: string; icon: Icon }[] = [
  ...topNav,
  ...groups.flatMap((group) => group.items),
  ...reportsNav,
  ...settingsNav,
  ...accountNav,
];

/**
 * The left-menu icon of the page being shown: the menu entry whose link is the longest match for
 * the URL, so `/purchases/vendors/new` still gets the Vendors icon. Pages with no menu entry
 * (onboarding) get none.
 */
export function useNavIcon(): { icon: Icon } | undefined {
  const pathname = usePathname();
  const { overrides, entries: extensionEntries } = useServerMenu();
  return useMemo(() => {
    let best: { href: string; icon: Icon } | undefined;
    // The app's own come first, so they win a tie.
    for (const entry of [...entries, ...extensionEntries]) {
      const matches = pathname === entry.href || pathname.startsWith(`${entry.href}/`);
      if (matches && (!best || entry.href.length > best.href.length)) best = entry;
    }
    // The same icon as the sidebar shows for that entry.
    return best && (overrides.get(best.href) ?? best);
  }, [pathname, overrides, extensionEntries]);
}
