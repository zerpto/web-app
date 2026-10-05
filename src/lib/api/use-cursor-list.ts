import { useInfiniteQuery } from "@tanstack/react-query";
import { api } from "./client";
import type { paths } from "./schema";

/** List endpoints using the spec's `?limit=&cursor=` → `{ data, next_cursor }` pagination. */
type ListPath = "/v1/users" | "/v1/api-keys";
type ListPage<P extends ListPath> =
  paths[P]["get"]["responses"][200]["content"]["application/json"];

/**
 * Cursor pagination with TanStack Query. (openapi-react-query's `useInfiniteQuery` sends
 * `cursor=0` on the first page, which isn't a valid cursor.) The query key starts with
 * `["get", path]`, so `invalidateQueries({ queryKey: ["get", path] })` refreshes it.
 */
export function useCursorList<P extends ListPath>(path: P, limit = 25) {
  return useInfiniteQuery({
    queryKey: ["get", path, { params: { query: { limit } } }, "infinite"],
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal }) => {
      const query = pageParam ? { limit, cursor: pageParam } : { limit };
      // Both list paths share the same query parameters; the cast picks one overload.
      const { data, error } = await api.GET(path as "/v1/users", { params: { query }, signal });
      if (error) throw error;
      return data as ListPage<P>;
    },
    getNextPageParam: (lastPage) => lastPage.next_cursor ?? null,
  });
}
