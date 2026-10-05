import { useInfiniteQuery } from "@tanstack/react-query";
import { api } from "./client";
import type { paths } from "./schema";

/** List endpoints using the spec's `?limit=&cursor=` → `{ data, next_cursor }` pagination. */
type ListPath = "/v1/users" | "/v1/api-keys" | "/v1/billing/invoices" | "/v1/billing/payments";
type ListPage<P extends ListPath> =
  paths[P]["get"]["responses"][200]["content"]["application/json"];
/** Filters other than `limit`/`cursor` (e.g. `invoice_id` on payments). */
type ListFilters<P extends ListPath> = Omit<
  NonNullable<paths[P]["get"]["parameters"]["query"]>,
  "limit" | "cursor"
>;

/**
 * Cursor pagination with TanStack Query. (openapi-react-query's `useInfiniteQuery` sends
 * `cursor=0` on the first page, which isn't a valid cursor.) The query key starts with
 * `["get", path]`, so `invalidateQueries({ queryKey: ["get", path] })` refreshes it.
 */
export function useCursorList<P extends ListPath>(
  path: P,
  { limit = 25, filters }: { limit?: number; filters?: ListFilters<P> } = {},
) {
  return useInfiniteQuery({
    queryKey: ["get", path, { params: { query: { limit, ...filters } } }, "infinite"],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) => {
      const query = { limit, ...filters, ...(pageParam ? { cursor: pageParam } : {}) };
      // All list paths share `limit`/`cursor`; the cast picks one overload.
      const { data, error } = await api.GET(path as "/v1/billing/payments", {
        params: { query },
        signal,
      });
      if (error) throw error;
      return data as ListPage<P>;
    },
    getNextPageParam: (lastPage) => lastPage.next_cursor ?? null,
  });
}
