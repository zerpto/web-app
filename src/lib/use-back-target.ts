"use client";

import { useRouter, useSearchParams } from "next/navigation";

/**
 * Where an edit form goes back to (back link, Cancel, and after saving). Edit links on a view page
 * add `?from=detail`; then `go()` steps back in history, which restores exactly what the user had
 * (the full detail page, or the list with its side panel open). Anywhere else it goes to the list.
 * `href` is the matching URL, for the back link's own target.
 */
export function useBackTarget(listHref: string, detailHref: string | undefined) {
  const router = useRouter();
  const from = useSearchParams().get("from");
  const fromDetail = Boolean(detailHref) && from === "detail";
  const href = fromDetail && detailHref ? detailHref : listHref;

  function go() {
    // Opened in a fresh tab there is nothing to step back to.
    if (fromDetail && window.history.length > 1) router.back();
    else router.push(href);
  }

  return { href, fromDetail, go };
}
