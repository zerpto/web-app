"use client";

import { usePathname } from "next/navigation";
import { isPageEnabled } from "@/lib/enabled-pages";
import { isChangePath, useAccess } from "@/lib/permissions";
import { NoAccessView, NotFoundView } from "./not-found-view";

/**
 * Shows the 404 for a page that is switched off (see `lib/enabled-pages.ts`) and the 403 for a page
 * the user's permissions (`data.permissions` of `/auth/me`) don't allow: `<module>.read` to view,
 * `<module>.manage` for `/new` and `/edit`. It renders the views itself rather than calling
 * `notFound()`: thrown from the layout, that would skip the shell and show the full-window page,
 * while these should keep the sidebar.
 */
export function PageGate({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const enabled = isPageEnabled(path);
  const access = useAccess(enabled);

  if (!enabled) return <NotFoundView />;
  // Wait for the permissions, so a restricted page never flashes before the 403.
  if (!access.ready) return null;
  if (!access.can(isChangePath(path) ? "manage" : "read", path)) return <NoAccessView />;
  return children;
}
