"use client";

// The sample items as this visit has changed them: created, edited, archived and restored. Held in
// memory only, so a reload brings the samples back. No API.

import { useCallback, useSyncExternalStore } from "react";
import { type SampleItem, ITEMS } from "./items-data";

let items = ITEMS;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function set(next: SampleItem[]) {
  items = next;
  listeners.forEach((listener) => listener());
}

export function useItems() {
  return useSyncExternalStore(
    subscribe,
    () => items,
    () => ITEMS,
  );
}

export function useItem(sku: string) {
  return useItems().find((item) => item.sku === sku);
}

export function useSaveItem() {
  /** Adds `item`, or replaces the one that had the SKU `was`. */
  return useCallback((item: SampleItem, was?: string) => {
    set(was ? items.map((other) => (other.sku === was ? item : other)) : [item, ...items]);
  }, []);
}

export function setItemStatus(sku: string, status: SampleItem["status"]) {
  set(items.map((item) => (item.sku === sku ? { ...item, status } : item)));
}
