"use client";

import { type Crumb, entries, useEntryLabels } from "@/components/app/use-breadcrumbs";

/**
 * Generic builders for a page's trail (`crumbs` on `PageHeader`, or `useBreadcrumbTrail`), which
 * starts after "Dashboard". They only know the left menu; anything specific to a page (a vendor,
 * a tab, a document number) is written as a plain `{ label, href? }` in that page. The last crumb
 * is the current page and never links, whatever `href` it carries.
 */
export function useCrumbs() {
  const labels = useEntryLabels();

  return {
    /** One crumb for a menu entry, linked to it: `nav("/purchases/vendors")` → `Vendors`. */
    nav(href: string): Crumb[] {
      const entry = entries.find((item) => item.href === href);
      return entry ? [{ label: labels.name(entry), href: entry.href }] : [];
    },

    /** A menu entry under its group, as the automatic trail does: `Purchases › Goods receipts`. */
    menu(href: string): Crumb[] {
      const entry = entries.find((item) => item.href === href);
      if (!entry) return [];
      const group = labels.group(entry);
      return [
        ...(group ? [{ label: group }] : []),
        { label: labels.name(entry), href: entry.href },
      ];
    },
  };
}
