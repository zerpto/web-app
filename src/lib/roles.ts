import { useMemo } from "react";
import { $api } from "@/lib/api/query";
import type { components } from "@/lib/api/schema";
import { useAllRows } from "@/lib/api/use-cursor-list";

export type Role = components["schemas"]["Role"];
export type Permission = components["schemas"]["Permission"];

/** Every role of the workspace (system roles and custom ones), all pages. */
export function useRoles() {
  const list = useAllRows("/v1/roles");
  return { ...list, roles: list.rows };
}

/** The permission catalogue (not paginated), grouped by module. */
export function usePermissionCatalog() {
  const query = $api.useQuery("get", "/v1/permissions", {}, { staleTime: 5 * 60_000 });
  const permissions = useMemo(() => query.data?.data ?? [], [query.data]);
  const modules = useMemo(() => {
    const byModule = new Map<string, Permission[]>();
    for (const permission of [...permissions].sort((a, b) => a.key.localeCompare(b.key))) {
      byModule.set(permission.module, [...(byModule.get(permission.module) ?? []), permission]);
    }
    return [...byModule.entries()].map(([module, items]) => ({ module, items }));
  }, [permissions]);
  return { ...query, permissions, modules };
}

/** What the signed-in user holds; they can only hand out permissions from this set. */
export function useMyPermissions() {
  const me = $api.useQuery("get", "/v1/auth/me");
  return useMemo(() => new Set(me.data?.permissions ?? []), [me.data]);
}
