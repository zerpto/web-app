"use client";

import { useCanManage } from "@/lib/permissions";

/**
 * Renders its children only when the user may change things on the current page, from
 * `data.permissions` of `/auth/me` (`<module>.manage`, see `lib/permissions`). Wrap buttons that
 * create, post, cancel, void or otherwise change a record; links to `/new` and `/edit` and `RowMenu`
 * items already hide themselves.
 */
export function Can({ children }: { children: React.ReactNode }) {
  return useCanManage() ? children : null;
}
