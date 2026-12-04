"use client";

import { useParams, usePathname } from "next/navigation";
import { Suspense } from "react";
import { ExtensionPage } from "@/components/extensions/extension-page";
import { PageSkeleton } from "@/components/ui/skeletons";
import { isPageEnabled } from "@/lib/enabled-pages";
import { isChangePath, useAccess } from "@/lib/permissions";
import { NoAccessView, NotFoundView } from "./not-found-view";
import { PlanLockedView } from "./plan-locked-view";

/**
 * Shows the 404 for a page that is switched off (see `lib/enabled-pages.ts`) and the 403 for a page
 * the user's permissions (`data.permissions` of `/auth/me`) don't allow: the key a menu entry names to view, its
 * `.manage` twin for `/new` and `/edit` (see `lib/permissions`). It renders the views itself rather than calling
 * `notFound()`: thrown from the layout, that would skip the shell and show the full-window page,
 * while these should keep the sidebar.
 *
 * Extension pages (the catch-all route) are only checked for being switched on here: what they need
 * is in their menu entry, not their path, so `ExtensionPage` checks it. It is rendered from here, in
 * the layout, because Next.js remounts a page whenever its path changes and an extension has to
 * stay mounted while the user moves between its own pages.
 */
export function PageGate({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const enabled = isPageEnabled(path);
  const access = useAccess();
  const isExtension = "extensionPath" in useParams();

  if (!enabled) return <NotFoundView />;
  if (isExtension) {
    return (
      <Suspense fallback={<PageSkeleton />}>
        <ExtensionPage />
      </Suspense>
    );
  }
  // Wait for the permissions, so a restricted page never flashes before the 403.
  if (!access.ready) return null;
  // A paid feature the plan doesn't include: offer the trial or a subscription, not a 403.
  if (access.locked(path)) return <PlanLockedView />;
  if (!access.can(isChangePath(path) ? "manage" : "read", path)) return <NoAccessView />;
  return children;
}
