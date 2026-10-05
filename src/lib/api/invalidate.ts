import type { QueryClient } from "@tanstack/react-query";

/**
 * Refreshes a resource everywhere it is cached: its list (`/v1/customers`), its detail queries
 * (`/v1/customers/{id}`) and anything below the path (`/v1/reports` covers every report).
 * Pass several paths to refresh related resources too.
 */
export function invalidateResource(queryClient: QueryClient, ...paths: string[]) {
  return queryClient.invalidateQueries({
    predicate: ({ queryKey }) => {
      const [method, path] = queryKey;
      return (
        method === "get" &&
        typeof path === "string" &&
        paths.some((p) => path === p || path.startsWith(`${p}/`))
      );
    },
  });
}
