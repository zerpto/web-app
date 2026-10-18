"use client";

import { useSearchParams } from "next/navigation";

/**
 * Where an edit form goes back to (back link, Cancel, and after saving). Edit links on a view page
 * add `?from=detail`, so the user returns to that page; anywhere else it is the list.
 */
export function useBackTarget(listHref: string, detailHref: string | undefined) {
  const from = useSearchParams().get("from");
  return detailHref && from === "detail" ? { href: detailHref, fromDetail: true } : { href: listHref, fromDetail: false };
}
