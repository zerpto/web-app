"use client";

import { useCallback } from "react";
import { useAccess } from "@/lib/permissions";

/**
 * Drops the menu entries the user may not view (`<module>.read` or `.manage` for the entry's page,
 * see `lib/permissions`). Until the permissions have loaded every entry stays, so the menu doesn't
 * jump; an entry for a page that has no permission rule is always shown. A paid feature the plan
 * doesn't include stays too: the menu shows it with a lock (`useAccess().locked`).
 */
export function useVisibleNav() {
  const access = useAccess();
  const { ready, can, locked } = access;
  return useCallback(
    <T extends { href: string }>(items: readonly T[]): T[] =>
      items.filter((item) => !ready || can("read", item.href) || locked(item.href)),
    [ready, can, locked],
  );
}
