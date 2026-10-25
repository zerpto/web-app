"use client";

import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";

/** One expense by id. */
export function useExpense(id: string | undefined) {
  return useApiQuery(
    "/v1/expenses/{id}",
    { id: id ?? "" },
    (request) => sdk.expenses.getExpense(request),
    { enabled: Boolean(id) },
  );
}
