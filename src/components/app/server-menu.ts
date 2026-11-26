import { PuzzlePieceIcon } from "@heroicons/react/24/outline";
import type { Menu, MenuItem } from "@/lib/api/extensions-client";
import { extensionKeyOf, isAppPath } from "@/lib/extension-routes";
import type { Locale } from "@/i18n/config";
import { menuIcons } from "./menu-icons";
import { groups, type NavGroup, type NavItem, reportsNav, topNav } from "./nav-config";

/** A block of the sidebar, in display order: loose entries, or a collapsible group. */
export type MenuSection =
  | { type: "items"; key: string; items: NavItem[] }
  | { type: "group"; key: string; group: NavGroup };

type GroupId = NavGroup["id"];

/** The server's group keys, as the app's group ids. */
export const GROUP_IDS: Partial<Record<string, GroupId>> = {
  sales: "sales",
  purchases: "purchases",
  inventory: "inventory",
  accounting: "accounting",
  "tax-assets": "taxAssets",
  catalog: "catalog",
};

/** What the app knows about each page the menu may point at (switched-on pages only). */
const routes = new Map<string, NavItem>(
  [...topNav, ...groups.flatMap((group) => group.items), ...reportsNav].map((item) => [
    item.href,
    item,
  ]),
);

const byOrder = <T extends { order: number; key: string }>(a: T, b: T) =>
  a.order - b.order || a.key.localeCompare(b.key);

/**
 * Turns `GET /v1/iam/menu` into sidebar sections: top-level entries and groups share one `order`
 * scale, entries inside a group sort by their own, and a group with nothing to show is left out.
 *
 * Nothing is added to what the server sends. An entry whose route the app has no page for is kept
 * only when its extension is in `loadable` (its frontend can be loaded), and dropped otherwise.
 */
export function serverSections(
  menu: Menu,
  locale: Locale,
  loadable: ReadonlySet<string>,
): MenuSection[] {
  const seen = new Set<string>();
  const toItems = (items: MenuItem[]): NavItem[] =>
    [...items].sort(byOrder).flatMap((entry): NavItem[] => {
      const known = routes.get(entry.route);
      const extension = !known && loadable.has(extensionKeyOf(entry.key)) && isAppPath(entry.route);
      if ((!known && !extension) || seen.has(entry.route)) return [];
      seen.add(entry.route);
      if (!known) {
        const createHref =
          entry.createRoute && isAppPath(entry.createRoute) ? entry.createRoute : undefined;
        return [
          {
            href: entry.route,
            label: "",
            title: entry.label[locale],
            icon: menuIcons[entry.icon] ?? PuzzlePieceIcon,
            creatable: Boolean(createHref),
            extension: { permission: entry.permission, createHref },
          },
        ];
      }
      return [
        {
          href: known.href,
          label: known.label,
          title: entry.label[locale],
          icon: menuIcons[entry.icon] ?? known.icon,
          badge: entry.badge === "approvals" ? ("approvals" as const) : undefined,
          // No `create_route` (always so for a read-only user) means no "+" shortcut.
          creatable: known.creatable && entry.createRoute === `${known.href}/new`,
        },
      ];
    });

  const top = [...menu.items].sort(byOrder).flatMap((entry) => {
    const [item] = toItems([entry]);
    return item ? [{ order: entry.order, key: entry.key, item }] : [];
  });

  const grouped = new Map<GroupId, { order: number; key: string; group: NavGroup }>();
  for (const group of menu.groups) {
    const id = GROUP_IDS[group.key];
    if (!id) continue;
    grouped.set(id, {
      order: group.order,
      key: group.key,
      group: { id, title: group.label[locale], items: toItems(group.items) },
    });
  }

  const sections: MenuSection[] = [];
  const blocks = [...top, ...grouped.values()].sort(byOrder);
  for (const block of blocks) {
    if ("group" in block) {
      if (block.group.items.length > 0) {
        sections.push({ type: "group", key: block.group.id, group: block.group });
      }
      continue;
    }
    const last = sections.at(-1);
    if (last?.type === "items") last.items.push(block.item);
    else sections.push({ type: "items", key: block.key, items: [block.item] });
  }
  return sections;
}
