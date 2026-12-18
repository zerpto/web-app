"use client";

// Vendors and customers archived or restored during this visit, by code. The sample records stay
// as they are; this map overrides their status. Held in memory only, so a reload brings the samples
// back. No API.

import { useSyncExternalStore } from "react";

type Status = "active" | "archived";

let statuses = new Map<string, Status>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

const EMPTY = new Map<string, Status>();

/** Every status changed so far: look a record up with `.get(code) ?? record.status`. */
export function usePartyStatuses() {
  return useSyncExternalStore(
    subscribe,
    () => statuses,
    () => EMPTY,
  );
}

/** The record's status as this visit has left it. */
export function usePartyStatus(code: string, fallback: Status) {
  return usePartyStatuses().get(code) ?? fallback;
}

export function setPartyStatus(code: string, status: Status) {
  statuses = new Map(statuses).set(code, status);
  listeners.forEach((listener) => listener());
}
