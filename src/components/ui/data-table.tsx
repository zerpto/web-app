"use client";

import clsx from "clsx";
import { useTranslations } from "next-intl";
import { Button } from "./button";
import { Card, QueryError, TableSkeleton } from "./page";

export type Column<T> = {
  id: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  align?: "right";
  /** Hidden below this breakpoint; put the essentials in the first column for phones. */
  hideBelow?: "sm" | "md" | "lg" | "xl";
  /** Header is visually hidden (e.g. an actions column). */
  srOnly?: boolean;
};

/** The parts of a `useCursorList` result that the table needs. */
export type TableList<T> = {
  rows: T[];
  isPending: boolean;
  isError: boolean;
  error: unknown;
  refetch: () => unknown;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => unknown;
};

const hide = { sm: "hidden sm:table-cell", md: "hidden md:table-cell", lg: "hidden lg:table-cell", xl: "hidden xl:table-cell" };

/**
 * Card with a table that handles loading, error, empty, "no matches" and "load more" for a
 * cursor-paginated list.
 */
export function DataTable<T>({
  list,
  columns,
  rowKey,
  empty,
  filtered = false,
  rowClassName,
}: {
  list: TableList<T>;
  columns: Column<T>[];
  rowKey: (row: T) => string;
  /** Shown when the list is empty and no filter is active. */
  empty: React.ReactNode;
  /** True when a search or filter is active, so an empty list means "no matches". */
  filtered?: boolean;
  rowClassName?: (row: T) => string | undefined;
}) {
  const t = useTranslations("common");
  const { rows } = list;

  return (
    <Card className="overflow-hidden">
      {list.isPending ? (
        <TableSkeleton rows={4} />
      ) : list.isError ? (
        <QueryError error={list.error} onRetry={() => list.refetch()} />
      ) : rows.length === 0 ? (
        filtered ? (
          <div className="px-6 py-14 text-center">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("noResults")}</h3>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{t("noResultsBody")}</p>
          </div>
        ) : (
          empty
        )
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-zinc-200 text-sm dark:divide-white/10">
            <thead className="bg-zinc-50 text-left text-xs font-medium text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
              <tr>
                {columns.map((column) => (
                  <th
                    key={column.id}
                    scope="col"
                    className={clsx(
                      "px-4 py-3 whitespace-nowrap sm:px-6",
                      column.align === "right" && "text-right",
                      column.hideBelow && hide[column.hideBelow],
                    )}
                  >
                    {column.srOnly ? <span className="sr-only">{column.header}</span> : column.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
              {rows.map((row) => (
                <tr
                  key={rowKey(row)}
                  className={clsx("hover:bg-zinc-50/60 dark:hover:bg-white/[0.02]", rowClassName?.(row))}
                >
                  {columns.map((column) => (
                    <td
                      key={column.id}
                      className={clsx(
                        "px-4 py-3.5 whitespace-nowrap sm:px-6",
                        column.align === "right" && "text-right tabular-nums",
                        column.hideBelow && hide[column.hideBelow],
                      )}
                    >
                      {column.cell(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {list.hasNextPage && (
        <div className="border-t border-zinc-200 px-6 py-3 text-center dark:border-white/10">
          <Button
            variant="ghost"
            size="sm"
            loading={list.isFetchingNextPage}
            onClick={() => list.fetchNextPage()}
          >
            {t("loadMore")}
          </Button>
        </div>
      )}
    </Card>
  );
}
