"use client";

import { XMarkIcon } from "@heroicons/react/20/solid";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Panels currently mounted in this tab; see `slideIn` in `SidePanel`. */
let openPanels = 0;

/** Width of the panel on large screens; the list makes room for it (see `SidePanelLayout`). */
export const SIDE_PANEL_WIDTH = "28rem";

/**
 * Lays out a list page with an optional detail panel on the right. The panel is a parallel-route
 * slot (`@panel`), so while it is open the list keeps its own space and stays usable.
 * Use it from the route's `layout.tsx`: `<SidePanelLayout panel={panel}>{children}</SidePanelLayout>`.
 */
export function SidePanelLayout({ children, panel }: { children: React.ReactNode; panel: React.ReactNode }) {
  return (
    <div className="transition-[padding] duration-200 has-[[data-side-panel]]:lg:pr-[28rem]">
      {children}
      {panel}
    </div>
  );
}

/**
 * Full-height detail panel that slides in from the right. Rendered by the `@panel/[id]` route, so
 * the URL is the record's own URL: reload or share it and the list shows with the panel open.
 * `closeHref` is the list the panel sits on.
 */
export function SidePanel({ children, closeHref }: { children: React.ReactNode; closeHref: string }) {
  const t = useTranslations("common");
  const router = useRouter();
  const [closing, setClosing] = useState(false);
  // Switching records remounts the panel (the route param changed). Only slide in when no panel is
  // on screen yet; otherwise the new content simply replaces the old one in place. Starts at 0 on
  // both server and client, so a hard load renders the same markup on each.
  const [slideIn] = useState(() => openPanels === 0);
  useEffect(() => {
    openPanels += 1;
    // The old panel unmounts after the new one rendered, so release it a moment later.
    return () => {
      window.setTimeout(() => {
        openPanels -= 1;
      }, 100);
    };
  }, []);

  function close() {
    if (closing) return;
    setClosing(true);
    // Let the slide-out finish before the route (and the panel) goes away.
    window.setTimeout(() => router.push(closeHref, { scroll: false }), 160);
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      // Dialogs opened from the panel (archive confirm) handle Escape themselves.
      if (event.key === "Escape" && !document.querySelector("[role='dialog']")) close();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <aside
      data-side-panel
      aria-label={t("details")}
      style={{ "--panel-width": SIDE_PANEL_WIDTH } as React.CSSProperties}
      className={clsx(
        "fixed inset-y-0 right-0 z-40 flex w-full flex-col border-l border-zinc-200 bg-white shadow-xl sm:w-(--panel-width) dark:border-white/10 dark:bg-zinc-950",
        closing ? "animate-panel-out" : slideIn && "animate-panel-in",
      )}
    >
      <div className="flex shrink-0 items-center justify-end gap-1 border-b border-zinc-200 px-2 py-1.5 dark:border-white/10">
        <button
          type="button"
          onClick={close}
          aria-label={t("close")}
          className="grid size-8 place-items-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-white"
        >
          <XMarkIcon aria-hidden="true" className="size-5" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
    </aside>
  );
}
