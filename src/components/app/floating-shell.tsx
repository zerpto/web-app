"use client";

import { Dialog, DialogBackdrop, DialogPanel } from "@headlessui/react";
import { Bars3Icon, XMarkIcon } from "@heroicons/react/24/outline";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PastDueBanner } from "./past-due-banner";
import { WorkspaceBrand } from "./workspace-switcher";

/**
 * The frame shared by the app and the settings areas: a floating, frosted sidebar on desktop
 * (inset from the window edge, with the page showing around and through it), a slide-over drawer
 * and a top bar on phones, and the page beside it.
 *
 * `rail` sets `--shell-rail`, the space the sidebar takes (its width plus the gap around it): the
 * page padding and the full-width blocks that run under the sidebar read it. `sidebar` renders the
 * menu; `onNavigate` is given in the mobile drawer so it can close after a click.
 */
export function FloatingShell({
  rail,
  sidebar,
  children,
}: {
  /** Tailwind arbitrary property setting the rail, e.g. `lg:[--shell-rail:19.5rem]`. */
  rail: string;
  sidebar: (options: { mobile: boolean; onNavigate?: () => void }) => React.ReactNode;
  children: React.ReactNode;
}) {
  const t = useTranslations("shell");
  const [open, setOpen] = useState(false);

  return (
    // A light purple page (white blocks on it) with soft colour and a pattern behind everything
    // (`app-shell-bg`), so the frosted menu always has something to show through it.
    <div
      className={clsx(
        "app-shell-bg min-h-dvh bg-purple-50 transition-[--shell-rail] duration-(--shell-motion,200ms) dark:bg-zinc-950",
        rail,
      )}
    >
      {/* Mobile drawer */}
      <Dialog open={open} onClose={setOpen} className="relative z-50 lg:hidden">
        <DialogBackdrop
          transition
          className="fixed inset-0 bg-zinc-950/40 backdrop-blur-sm transition-opacity duration-200 data-closed:opacity-0"
        />
        <div className="fixed inset-0 flex">
          <DialogPanel
            transition
            className="relative flex w-full max-w-72 flex-1 transition duration-200 ease-out data-closed:-translate-x-full"
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={t("closeSidebar")}
              className="absolute top-4 -right-12 grid size-9 place-items-center rounded-lg text-white"
            >
              <XMarkIcon aria-hidden="true" className="size-6" />
            </button>
            {sidebar({ mobile: true, onNavigate: () => setOpen(false) })}
          </DialogPanel>
        </div>
      </Dialog>

      {/* Desktop sidebar: floats inside its rail with a gap all round, so the full-width blocks
      running under it show around its edges too. The gap lets clicks through to them. */}
      <aside className="hidden lg:pointer-events-none lg:fixed lg:inset-y-0 lg:z-30 lg:flex lg:w-(--shell-rail) lg:flex-col lg:p-3">
        {sidebar({ mobile: false })}
      </aside>

      {/* Mobile top bar */}
      <div className="sticky top-0 z-40 flex items-center gap-3 border-b border-zinc-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden dark:border-white/10 dark:bg-zinc-950/90">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t("openSidebar")}
          className="grid size-9 place-items-center rounded-lg text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-white/5"
        >
          <Bars3Icon aria-hidden="true" className="size-6" />
        </button>
        <WorkspaceBrand />
      </div>

      {/* `--side-push` is the room a panel docked beside the sidebar takes (0 otherwise). */}
      <main className="lg:pl-[calc(var(--shell-rail)_+_var(--side-push))]">
        <PastDueBanner />
        <div className="mx-auto px-(--gutter) lg:py-3">{children}</div>
      </main>
    </div>
  );
}

/** The frosted panel itself, shared by every sidebar. Not rounded or inset on the mobile drawer. */
export function SidebarPanel({ children }: { children: React.ReactNode }) {
  return (
    // On desktop the menu is frosted glass: full-width blocks run on underneath it (`bleed`), and a
    // light blur keeps their row bands visible through it. The mobile drawer stays opaque.
    //
    // The blur is its own layer behind the content, not on the panel: an element with a
    // `backdrop-filter` stops the filters of its children from working, and the bars pinned to the
    // top and bottom (`sidebarGlass`) need theirs to hide the menu scrolling under them.
    <div className="relative isolate flex grow flex-col overflow-hidden border-r border-zinc-200 bg-zinc-50 shadow-xl lg:pointer-events-auto lg:rounded-lg lg:border lg:bg-zinc-50/30 dark:border-white/10 dark:bg-zinc-900/50 dark:shadow-black/40 dark:lg:bg-zinc-900/25">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10 hidden rounded-[inherit] backdrop-blur-sm lg:block"
      />
      {children}
    </div>
  );
}

/**
 * Background of the bars pinned to the top and bottom of a sidebar: lets the menu scroll behind
 * them. `padding` replaces the default side padding (the app sidebar uses one value in both
 * states, so its logo and avatar stay put when it collapses).
 */
export const sidebarGlass = (collapsed = false, padding?: string) =>
  clsx(
    "relative z-10 bg-zinc-50/45 backdrop-blur-md dark:bg-zinc-900/35",
    padding ?? (collapsed ? "px-2" : "px-4"),
  );
