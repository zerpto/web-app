"use client";

// The line tables of the dummy documents are `DataTable`s inside the document's card, with its
// search. These are the small pieces the four pages share around it.

import clsx from "clsx";
import type { TableList } from "@/components/ui/data-table";
import { SearchField } from "@/components/ui/search-field";

/** Sample rows as a `DataTable` list: all loaded, nothing pending, no further pages. */
export function staticList<T>(rows: T[]): TableList<T> {
  return {
    rows,
    isPending: false,
    isError: false,
    error: null,
    refetch: () => {},
    hasNextPage: false,
    isFetchingNextPage: false,
    fetchNextPage: () => {},
  };
}

/**
 * The body of a card that holds a `DataTable`: no padding of its own. The table's first and last
 * cells (and its search bar) take the card's 1.25rem inset through `--row-start` and `--gutter`.
 * The card does not run under the sidebar, so `--shell-rail` is 0 inside: a frozen first column
 * then sticks at the card's left edge, with no spacer the sidebar's width before it.
 */
export const tableCardBody = "[--gutter:1.25rem] [--row-start:1.25rem] [--shell-rail:0px]";

/** True when one of `texts` contains `query` (any case). An empty query matches everything. */
export function matchesQuery(query: string, ...texts: (string | undefined)[]) {
  const q = query.trim().toLocaleLowerCase();
  return !q || texts.some((text) => text?.toLocaleLowerCase().includes(q));
}

/**
 * An item on one line: its name, cut with "…" when long (the full name on hover), and its code
 * beside it, muted. With `codeColumn` the code has its own column from `xl`, so it shows here
 * only below that.
 */
export function ItemCell({
  description,
  code,
  codeColumn = true,
}: {
  description: string;
  code: string;
  codeColumn?: boolean;
}) {
  return (
    <span
      className="flex max-w-[26rem] min-w-0 items-baseline gap-2"
      title={`${description} · ${code}`}
    >
      <span className="truncate font-medium text-zinc-900 dark:text-white">{description}</span>
      <span
        className={clsx(
          "shrink-0 font-mono text-[11px] text-zinc-500 dark:text-zinc-400",
          codeColumn && "xl:hidden",
        )}
      >
        {code}
      </span>
    </span>
  );
}

/**
 * The search bar of a `DataTable`, for a card that shows several tables under one search (a
 * receipt's lines grouped by order). Looks like the table's own bar.
 */
export function TableSearchBar({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <div className="border-b border-zinc-200 py-2.5 pr-(--gutter) pl-(--row-start) dark:border-white/10">
      <SearchField
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        label={placeholder}
      />
    </div>
  );
}
