"use client";

import { usePathname } from "next/navigation";
import { isPageEnabled } from "@/lib/enabled-pages";
import { NotFoundView } from "./not-found-view";

/**
 * Shows the 404 for a page that is switched off (see `lib/enabled-pages.ts`). It renders the view
 * itself rather than calling `notFound()`: thrown from the layout, that would skip the shell and
 * show the full-window page, while a switched-off page should keep the sidebar.
 */
export function PageGate({ children }: { children: React.ReactNode }) {
  if (!isPageEnabled(usePathname())) return <NotFoundView />;
  return children;
}
