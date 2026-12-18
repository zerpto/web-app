"use client";

import { useCallback, useSyncExternalStore } from "react";

const KEY = "zerpto.sidebar-collapsed";
const CHANGE_EVENT = "zerpto:sidebar-change";

function read() {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

/*
 * Holds: a part of a page that needs the room (a preview beside the menu) can keep the menu
 * collapsed while it is open, without changing the saved choice. `holds` counts them; when the
 * user expands the menu during a hold, `released` lets their click win until the holds end.
 */
let holds = 0;
let released = false;
const held = () => holds > 0 && !released;
const notify = () => window.dispatchEvent(new Event(CHANGE_EVENT));

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange); // another tab toggled it
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/**
 * Desktop sidebar: full width or an icon rail. Remembered in this browser, shared across tabs.
 * Also collapsed while something holds it (`holdSidebarCollapsed`).
 */
export function useSidebarCollapsed() {
  const saved = useSyncExternalStore(subscribe, read, () => false);
  const holding = useSyncExternalStore(subscribe, held, () => false);
  const setCollapsed = useCallback((value: boolean) => {
    // Expanding during a hold: the user's choice wins over the hold.
    if (!value && holds > 0) released = true;
    try {
      localStorage.setItem(KEY, value ? "1" : "0");
    } catch {
      // Storage blocked: the toggle still works for this page view through the event below.
    }
    notify();
  }, []);
  return [saved || holding, setCollapsed] as const;
}

/**
 * Keeps the desktop sidebar collapsed until the returned function is called, for a panel that
 * opens beside it and needs the width (the attachment preview, through `UiProvider`'s
 * `shell.holdSidebarCollapsed`). The saved choice is untouched, so the menu comes back as it was
 * when the last hold is released.
 */
export function holdSidebarCollapsed() {
  holds += 1;
  released = false;
  notify();
  let done = false;
  return () => {
    if (done) return;
    done = true;
    holds -= 1;
    if (holds === 0) released = false;
    notify();
  };
}
