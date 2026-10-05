import { useMemo, useSyncExternalStore } from "react";
import type { components } from "@/lib/api/schema";

type TokenPair = components["schemas"]["TokenPair"];

export type Session = {
  accessToken: string;
  refreshToken: string;
  /** Epoch ms when the access token expires. */
  expiresAt: number;
};

/** Why the last session ended, so the UI can pick the right redirect/message. */
export type SessionEndReason = "signed_out" | "expired";

const KEY = "zerpto.session";
const CHANGE_EVENT = "zerpto:session-change";

let endReason: SessionEndReason | null = null;

/*
 * Tokens live in Web Storage so the browser can call the API directly:
 *  - localStorage:   "Keep me signed in" (survives restarts, shared across tabs)
 *  - sessionStorage: otherwise (cleared when the tab closes)
 */

function readRaw(): string | null {
  try {
    return sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function parse(raw: string | null): Session | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Session;
  } catch {
    return null;
  }
}

function notify() {
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function getSession(): Session | null {
  return parse(readRaw());
}

/**
 * Stores a token pair. `persist` picks the storage; omit it on refresh to keep the current one.
 */
export function saveTokens(tokens: TokenPair, persist?: boolean) {
  const keep = persist ?? localStorage.getItem(KEY) !== null;
  const session: Session = {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiresAt: Date.now() + tokens.expires_in * 1000,
  };

  (keep ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(session));
  (keep ? sessionStorage : localStorage).removeItem(KEY);
  endReason = null;
  notify();
}

export function clearSession(reason: SessionEndReason) {
  sessionStorage.removeItem(KEY);
  localStorage.removeItem(KEY);
  endReason = reason;
  notify();
}

export function getSessionEndReason() {
  return endReason;
}

function subscribe(onChange: () => void) {
  // `storage` fires for changes made in other tabs (e.g. sign-out or token rotation there).
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY || event.key === null) onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** `undefined` until hydrated (storage is browser-only), then the session or `null`. */
export function useSession(): Session | null | undefined {
  const raw = useSyncExternalStore(subscribe, readRaw, () => undefined);
  return useMemo(() => (raw === undefined ? undefined : parse(raw)), [raw]);
}
