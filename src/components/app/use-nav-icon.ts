"use client";

import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { type Icon, groups, reportsNav, topNav } from "./nav-config";
import { accountNav } from "./account-nav";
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
  return useMemo(() => {
    let best: { href: string; icon: Icon } | undefined;
    for (const entry of entries) {
      const matches = pathname === entry.href || pathname.startsWith(`${entry.href}/`);
      if (matches && (!best || entry.href.length > best.href.length)) best = entry;
    }
    return best;
  }, [pathname]);
}
