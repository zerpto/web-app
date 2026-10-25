"use client";

import { useTranslations } from "next-intl";
import { type Crumb, entries } from "@/components/app/use-breadcrumbs";

/**
 * Generic builders for a page's trail (`crumbs` on `PageHeader`, or `useBreadcrumbTrail`), which
 * starts after "Dashboard". They only know the left menu; anything specific to a page (a vendor,
 * a tab, a document number) is written as a plain `{ label, href? }` in that page. The last crumb
 * is the current page and never links, whatever `href` it carries.
 */
export function useCrumbs() {
  const t = useTranslations("shell");
  const label = (key: string) => t(key as Parameters<typeof t>[0]);

  return {
    /** One crumb for a menu entry, linked to it: `nav("/purchases/vendors")` → `Vendors`. */
    nav(href: string): Crumb[] {
      const entry = entries.find((item) => item.href === href);
      return entry ? [{ label: label(entry.label), href: entry.href }] : [];
    },

    /** A menu entry under its group, as the automatic trail does: `Purchases › Goods receipts`. */
    menu(href: string): Crumb[] {
      const entry = entries.find((item) => item.href === href);
      if (!entry) return [];
      return [
        ...(entry.group ? [{ label: label(`groups.${entry.group}`) }] : []),
        { label: label(entry.label), href: entry.href },
      ];
    },
  };
}
