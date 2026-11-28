import { PuzzlePieceIcon } from "@heroicons/react/24/outline";
import type { Menu, MenuItem, SettingsMenu, SettingsMenuItem } from "@/lib/api/extensions-client";
import { extensionKeyOf, isAppPath, isSettingsPath } from "@/lib/extension-routes";
import type { Locale } from "@/i18n/config";
import { menuIcons } from "./menu-icons";
import { groups, type NavGroup, type NavItem, reportsNav, topNav } from "./nav-config";
import { settingsNav } from "./settings-nav";

/** A block of a sidebar, in display order: loose entries, or a collapsible group. */
export type MenuSection =
  | { type: "items"; key: string; items: NavItem[] }
  | { type: "group"; key: string; title: string; items: NavItem[] };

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

/** The same for the workspace settings menu. */
const settingsRoutes = new Map<string, NavItem>(settingsNav.map((item) => [item.href, item]));

const byOrder = <T extends { order: number; key: string }>(a: T, b: T) =>
  a.order - b.order || a.key.localeCompare(b.key);

type Entry = MenuItem | SettingsMenuItem;

/**
 * Turns server entries into sidebar sections: loose entries and groups share one `order` scale,
 * entries inside a group sort by their own, and a group with nothing to show is left out.
 *
 * Nothing is added to what the server sends. An entry whose route the app has no page for
 * (`known`) is kept only when its extension is in `loadable` (its frontend can be loaded) and
 * `servable` accepts the path, and dropped otherwise.
 */
function sections(
  menu: {
    items: Entry[];
    groups: { key: string; order: number; label: Record<Locale, string>; items: Entry[] }[];
  },
  locale: Locale,
  loadable: ReadonlySet<string>,
  known: ReadonlyMap<string, NavItem>,
  servable: (path: string) => boolean,
): MenuSection[] {
  const seen = new Set<string>();
  const toItems = (items: Entry[]): NavItem[] =>
    [...items].sort(byOrder).flatMap((entry): NavItem[] => {
      const own = known.get(entry.route);
      const extension = !own && loadable.has(extensionKeyOf(entry.key)) && servable(entry.route);
      if ((!own && !extension) || seen.has(entry.route)) return [];
      seen.add(entry.route);
      const createRoute = "createRoute" in entry ? entry.createRoute : undefined;
      if (!own) {
        const createHref = createRoute && isAppPath(createRoute) ? createRoute : undefined;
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
      const badge = "badge" in entry ? entry.badge : undefined;
      return [
        {
          href: own.href,
          label: own.label,
          title: entry.label[locale],
          icon: menuIcons[entry.icon] ?? own.icon,
          badge: badge === "approvals" ? ("approvals" as const) : undefined,
          // No `create_route` (always so for a read-only user) means no "+" shortcut.
          creatable: own.creatable && createRoute === `${own.href}/new`,
        },
      ];
    });

  const loose = [...menu.items].sort(byOrder).flatMap((entry) => {
    const [item] = toItems([entry]);
    return item ? [{ order: entry.order, key: entry.key, item }] : [];
  });
  const grouped = [...menu.groups].sort(byOrder).map((group) => ({
    order: group.order,
    key: group.key,
    title: group.label[locale],
    items: toItems(group.items),
  }));

  const result: MenuSection[] = [];
  for (const block of [...loose, ...grouped].sort(byOrder)) {
    if ("items" in block) {
      const { key, title, items } = block;
      if (items.length > 0) result.push({ type: "group", key: `group ${key}`, title, items });
      continue;
    }
    const last = result.at(-1);
    if (last?.type === "items") last.items.push(block.item);
    else result.push({ type: "items", key: block.key, items: [block.item] });
  }
  return result;
}

/** The main sidebar of `GET /v1/iam/menu`. */
export function serverSections(menu: Menu, locale: Locale, loadable: ReadonlySet<string>) {
  return sections(menu, locale, loadable, routes, isAppPath);
}

/** The workspace settings menu of the same answer; any group key is shown. */
export function serverSettingsSections(
  settings: SettingsMenu,
  locale: Locale,
  loadable: ReadonlySet<string>,
) {
  return sections(settings, locale, loadable, settingsRoutes, isSettingsPath);
}
