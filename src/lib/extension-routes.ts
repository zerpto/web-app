/**
 * Which extension owns a URL the app has no page for. Pure functions over the server menu and the
 * extensions' manifests; the loading itself is in `extension-host/`.
 */
import { remoteName, ROUTES_EXPOSE } from "@zerpto/ui/federation";
import type {
  Extension,
  LocalizedText,
  Menu,
  MenuItem,
  SettingsMenuItem,
} from "@/lib/api/extensions-client";

/** The remote to load, taken from an extension's approved manifest and nowhere else. */
export type ExtensionRemoteRef = {
  key: string;
  /** Module Federation remote name. */
  name: string;
  /** URL of the remote's `mf-manifest.json`. */
  entry: string;
  expose: string;
};

/** One app path a menu entry points at (its `route` or `create_route`). */
export type ExtensionRoute = {
  path: string;
  /** The entry's main route; `path` differs from it for the create route. */
  href: string;
  isCreate: boolean;
  /** `null` when the owning extension has no frontend the app can load. */
  remote: ExtensionRemoteRef | null;
  permission: string | null;
  /** Whether `GET /v1/iam/menu` lists the entry for this user. */
  inMenu: boolean;
  /** Which menu the entry belongs to; `group` is a key of that menu's groups. */
  area: "menu" | "settings";
  key: string;
  group: string | null;
  label: LocalizedText;
  icon: string;
};

/** `zerpto.order.sales-orders` belongs to the extension `zerpto.order`. */
export const extensionKeyOf = (menuKey: string) => menuKey.split(".").slice(0, 2).join(".");

/** The prefix of an extension's menu keys: `zerpto.order` for `@zerpto/order`. */
export const namespaceOf = (extension: Extension) => extension.fullKey.slice(1).replace("/", ".");

/** A path inside this app: absolute, and not `//host` (or `/\host`, which browsers read alike). */
export const isAppPath = (path: string) => /^\/(?![/\\])/.test(path);

/** A path below `/settings/`, with no segment that climbs out of it. */
export const isSettingsPath = (path: string) =>
  path.startsWith("/settings/") && !/(^|\/)(\.|%2e){1,2}(\/|$)|\\/i.test(path);

function isHttpUrl(value: string) {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

/**
 * The remote of an extension the app may load: first-party, approved, enabled for the workspace,
 * with a Module Federation frontend that exposes the contract's module. Otherwise `null`.
 */
export function remoteOf(extension: Extension): ExtensionRemoteRef | null {
  const frontend = extension.manifest?.frontend;
  const allowed =
    extension.party === "1st" &&
    extension.status === "approved" &&
    (extension.core || extension.enabled === true);
  if (!allowed || frontend?.mode !== "module-federation") return null;
  if (frontend.expose !== ROUTES_EXPOSE || !isHttpUrl(frontend.remote)) return null;
  return {
    key: extension.key,
    name: remoteName(extension.key),
    entry: frontend.remote,
    expose: frontend.expose,
  };
}

/** A path without query, hash or trailing slash, percent-decoded (`/%40acme` is `/@acme`). */
function normalize(path: string) {
  const clean = path.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  try {
    return decodeURIComponent(clean);
  } catch {
    return clean;
  }
}

/**
 * Every path the menu and the loadable extensions' manifests name. The manifests add the entries
 * the server left out of this user's menu, so their URLs answer "no access" (or offer the plan)
 * rather than "not found".
 */
export function extensionRoutes(menu: Menu, extensions: Extension[]): ExtensionRoute[] {
  const remotes = new Map<string, ExtensionRemoteRef>();
  for (const extension of extensions) {
    const remote = remoteOf(extension);
    if (remote) remotes.set(namespaceOf(extension), remote);
  }

  const routes = new Map<string, ExtensionRoute>();
  const add = (item: MenuItem, inMenu: boolean, area: ExtensionRoute["area"] = "menu") => {
    const remote = remotes.get(extensionKeyOf(item.key)) ?? null;
    for (const [path, isCreate] of [
      [item.route, false],
      [item.createRoute, true],
    ] as const) {
      if (!path || !isAppPath(path)) continue;
      const id = `${item.key} ${isCreate}`;
      // The server's entry comes first and wins over the manifest's copy of it.
      if (routes.has(id)) continue;
      routes.set(id, {
        path: normalize(path),
        href: item.route,
        isCreate,
        remote,
        area,
        permission: item.permission,
        // A read-only user's entry has no create route, but the entry itself is in their menu.
        inMenu: inMenu || Boolean(routes.get(`${item.key} false`)?.inMenu),
        key: item.key,
        group: item.group,
        label: item.label,
        icon: item.icon,
      });
    }
  };

  const addSetting = (item: SettingsMenuItem, group: string | null, inMenu: boolean) => {
    if (isSettingsPath(item.route)) add({ ...item, group }, inMenu, "settings");
  };

  [...menu.items, ...menu.groups.flatMap((group) => group.items)].forEach((item) =>
    add(item, true),
  );
  menu.settings?.items.forEach((item) => addSetting(item, null, true));
  menu.settings?.groups.forEach((group) =>
    group.items.forEach((item) => addSetting(item, group.key, true)),
  );
  for (const extension of extensions) {
    const namespace = namespaceOf(extension);
    if (!remotes.has(namespace)) continue;
    for (const item of extension.manifest?.frontend?.menu ?? []) {
      if (extensionKeyOf(item.key) === namespace) add(item, false);
    }
    // A server without a settings menu leaves nothing to compare with: the entry's permission
    // alone then decides.
    for (const item of extension.manifest?.frontend?.settingsMenu ?? []) {
      if (extensionKeyOf(item.key) === namespace) {
        addSetting(item, item.group, menu.settings === undefined);
      }
    }
  }
  return [...routes.values()];
}

/**
 * The route owning `path`: the longest whole-segment prefix (`/` matches only itself). `null` when
 * nothing matches or the owner has no frontend to load. Any shape of path may match, including the
 * `/@{party}/{extension}/…` one reserved for other parties.
 */
export function resolveExtensionRoute(
  path: string,
  routes: ExtensionRoute[],
): (ExtensionRoute & { remote: ExtensionRemoteRef }) | null {
  const target = normalize(path);
  const rank = (route: ExtensionRoute) => [
    route.path.length,
    Number(Boolean(route.remote)),
    Number(route.inMenu),
    Number(route.isCreate),
  ];
  const [best] = routes
    .filter(
      (route) =>
        target === route.path || (route.path !== "/" && target.startsWith(`${route.path}/`)),
    )
    .sort((a, b) => {
      const other = rank(b);
      const index = rank(a).findIndex((value, i) => value !== other[i]);
      return index === -1 ? a.key.localeCompare(b.key) : other[index] - rank(a)[index];
    });
  return best?.remote ? { ...best, remote: best.remote } : null;
}
