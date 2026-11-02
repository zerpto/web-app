"use client";

import clsx from "clsx";
import { useTranslations } from "next-intl";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type Shortcut = { key: string; label: string; run: () => void };

type Registry = {
  /** True while the hint bar is open, waiting for the letter. */
  armed: boolean;
  register: (shortcut: Shortcut) => () => void;
};

const ShortcutContext = createContext<Registry | null>(null);

/** How long the hint bar waits for the second key before closing. */
const LEADER_TIMEOUT_MS = 3000;

const MODIFIER_KEYS = new Set(["Meta", "Control", "Alt", "Shift"]);

/**
 * Two-step keyboard shortcuts. Press Cmd/Ctrl + `.` (the leader), release, then press a letter. A bar
 * lists the letters the current page has registered with `useShortcut`. Letters never act on their
 * own, so typing is never hijacked.
 */
export function ShortcutProvider({ children }: { children: React.ReactNode }) {
  const [shortcuts, setShortcuts] = useState<Shortcut[]>([]);
  const [armed, setArmed] = useState(false);
  const shortcutsRef = useRef(shortcuts);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    shortcutsRef.current = shortcuts;
  }, [shortcuts]);

  const register = useCallback((shortcut: Shortcut) => {
    setShortcuts((list) => [...list, shortcut]);
    return () => setShortcuts((list) => list.filter((s) => s !== shortcut));
  }, []);

  useEffect(() => {
    function disarm() {
      window.clearTimeout(timer.current);
      setArmed(false);
    }

    function onKey(event: KeyboardEvent) {
      if (!armed) {
        const leader =
          (event.metaKey || event.ctrlKey) &&
          !event.altKey &&
          !event.shiftKey &&
          (event.key === "." || event.code === "Period");
        // A modal dialog (including the mobile drawer) owns the keyboard.
        if (!leader || document.querySelector('[role="dialog"]')) return;
        event.preventDefault();
        setArmed(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(disarm, LEADER_TIMEOUT_MS);
        return;
      }

      // Releasing Cmd/Ctrl fires keys of its own: ignore bare modifiers.
      if (MODIFIER_KEYS.has(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      disarm();
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      shortcutsRef.current.findLast((s) => s.key === event.key.toLowerCase())?.run();
    }

    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", disarm, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", disarm, true);
      window.clearTimeout(timer.current);
    };
  }, [armed]);

  const value = useMemo(() => ({ armed, register }), [armed, register]);

  return (
    <ShortcutContext.Provider value={value}>
      {children}
      {armed && <ShortcutBar shortcuts={shortcuts} />}
    </ShortcutContext.Provider>
  );
}

function ShortcutBar({ shortcuts: registered }: { shortcuts: Shortcut[] }) {
  const t = useTranslations("shell.shortcuts");
  // A key registered twice (e.g. by a page and the shell) shows once; the latest one wins.
  const shortcuts = [...new Map(registered.map((s) => [s.key, s])).values()];
  return (
    <div
      role="status"
      className="fixed bottom-4 left-1/2 z-60 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-4 rounded-xl bg-zinc-900 px-4 py-2 text-[13px] text-zinc-200 shadow-xl ring-1 ring-white/10 dark:bg-zinc-800"
    >
      {shortcuts.length ? (
        shortcuts.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5">
            <kbd className="grid min-w-5 place-items-center rounded bg-white/15 px-1.5 text-xs font-semibold text-white uppercase">
              {s.key}
            </kbd>
            {s.label}
          </span>
        ))
      ) : (
        <span>{t("none")}</span>
      )}
      <span className="flex items-center gap-1.5 text-zinc-400">
        <kbd className="rounded bg-white/10 px-1.5 text-xs">Esc</kbd>
        {t("cancel")}
      </span>
    </div>
  );
}

/**
 * Registers a page shortcut while the calling component is mounted: Cmd/Ctrl + `.`, then `key`.
 * `label` is what the hint bar shows.
 */
export function useShortcut(key: string, label: string, run: (() => void) | undefined) {
  const registry = useContext(ShortcutContext);
  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  });
  const register = registry?.register;
  const enabled = Boolean(run);
  useEffect(() => {
    if (!enabled) return;
    return register?.({ key: key.toLowerCase(), label, run: () => runRef.current?.() });
  }, [register, key, label, enabled]);
}

/**
 * The key badge for a shortcut's target: shown only while the hint bar is open. `tone="brand"` sits
 * inside a filled brand button; `tone="neutral"` is a dark chip for icon buttons and fields, placed
 * with `className` (the target needs `relative`).
 */
export function ShortcutBadge({
  shortcut,
  tone = "brand",
  className,
}: {
  shortcut: string;
  tone?: "brand" | "neutral";
  className?: string;
}) {
  const registry = useContext(ShortcutContext);
  if (!registry?.armed) return null;
  return (
    <kbd
      aria-hidden="true"
      className={clsx(
        "grid min-w-5 place-items-center rounded px-1 text-xs font-semibold uppercase",
        tone === "brand"
          ? "bg-white/25 text-white"
          : "bg-zinc-900 text-white ring-1 ring-white/20 dark:bg-white dark:text-zinc-900",
        className,
      )}
    >
      {shortcut}
    </kbd>
  );
}

/**
 * A direct shortcut, Cmd/Ctrl + `key`, kept beside the two-step one for the keys people already
 * know. Pass `undefined` for `run` to leave it off.
 */
export function useHotkey(key: string, run: (() => void) | undefined) {
  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  });
  const enabled = Boolean(run);
  useEffect(() => {
    if (!enabled) return;
    function onKey(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey) return;
      if (event.key.toLowerCase() !== key.toLowerCase()) return;
      event.preventDefault();
      runRef.current?.();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [key, enabled]);
}
