import { useInfiniteQuery } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import { api } from "./client";
import type { paths } from "./schema";

type GetOperation<P> = P extends keyof paths
  ? paths[P] extends { get: infer G }
    ? G
    : never
  : never;

type CursorPage = { data: unknown[]; next_cursor?: string | null };

/** Every GET path that answers with the spec's `{ data, next_cursor }` pagination. */
export type ListPath = {
  [P in keyof paths]: GetOperation<P> extends {
    responses: { 200: { content: { "application/json": CursorPage } } };
  }
    ? P
    : never;
}[keyof paths];

type ListPage<P extends ListPath> =
  GetOperation<P> extends { responses: { 200: { content: { "application/json": infer R } } } }
    ? R
    : never;

/** Query parameters other than `limit` / `cursor` (e.g. `status`, `customer_id`, `q`). */
export type ListFilters<P extends ListPath> = GetOperation<P> extends {
  parameters: { query?: infer Q };
}
  ? Omit<NonNullable<Q>, "limit" | "cursor">
  : never;

export type ListRow<P extends ListPath> = ListPage<P> extends { data: (infer R)[] } ? R : never;

/**
 * Cursor pagination with TanStack Query. (openapi-react-query's `useInfiniteQuery` sends
 * `cursor=0` on the first page, which isn't a valid cursor.) The query key starts with
 * `["get", path]`, so `invalidateQueries({ queryKey: ["get", path] })` refreshes it. `rows`
 * is every loaded page, flattened.
 */
export function useCursorList<P extends ListPath>(
  path: P,
  {
    limit = 25,
    filters,
    enabled = true,
    pathParams,
  }: {
    limit?: number;
    filters?: ListFilters<P>;
    enabled?: boolean;
    /** Values for `{id}`-style segments, e.g. `/v1/bank/statements/{id}/lines`. */
    pathParams?: Record<string, string>;
  } = {},
) {
  const query = useInfiniteQuery({
    queryKey: [
      "get",
      path,
      { params: { ...(pathParams && { path: pathParams }), query: { limit, ...filters } } },
      "infinite",
    ],
    initialPageParam: null as string | null,
    enabled,
    queryFn: async ({ pageParam, signal }) => {
      const params = {
        ...(pathParams && { path: pathParams }),
        query: { limit, ...filters, ...(pageParam ? { cursor: pageParam } : {}) },
      };
      // The path union can't satisfy openapi-fetch's overloads; every list path shares the shape.
      const { data, error } = await api.GET(path as "/v1/users", { params: params as never, signal });
      if (error) throw error;
      return data as unknown as ListPage<P>;
    },
    getNextPageParam: (lastPage) => (lastPage as CursorPage).next_cursor ?? null,
  });

  const pages = query.data?.pages;
  const rows = useMemo(
    () => (pages?.flatMap((page) => (page as CursorPage).data) ?? []) as ListRow<P>[],
    [pages],
  );
  return { ...query, rows };
}

/**
 * Loads every page of a small lookup list (chart of accounts, tax rates, open invoices of one
 * party…) at the API's maximum page size. `isComplete` is true once the last page arrived.
 */
export function useAllRows<P extends ListPath>(
  path: P,
  options: { filters?: ListFilters<P>; enabled?: boolean; pathParams?: Record<string, string> } = {},
) {
  const list = useCursorList(path, { limit: 100, ...options });
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list;
  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);
  return { ...list, isComplete: !list.isPending && !hasNextPage };
}
