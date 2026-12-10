"use client";

import { useEffect } from "react";

/**
 * Pushes the app's content (breadcrumbs, banners, page) right by `push` while it is set, for a
 * panel docked beside the sidebar, such as the attachment preview. It sets `--side-push` on
 * <html>, which the shell adds to the content's left padding (see globals.css); the change
 * animates. `push` is any CSS length, e.g. `calc(min(46rem, 44vw) - 0.75rem)`; null releases it.
 */
export function useSidePush(push: string | null) {
  useEffect(() => {
    if (!push) return;
    const root = document.documentElement;
    root.style.setProperty("--side-push", push);
    return () => {
      root.style.removeProperty("--side-push");
    };
  }, [push]);
}
