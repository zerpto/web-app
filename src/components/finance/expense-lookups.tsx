"use client";

import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";

/** One expense by id. */
export function useExpense(id: string | undefined) {
  return useApiQuery(
    "/v1/expenses/{id}",
    { id: id ?? "" },
    (request) => sdk.expenses.getExpense(request),
    {
      enabled: Boolean(id),
      // A video is converted after upload; read the expense again until it is ready (or failed).
      refetchInterval: (query) =>
        query.state.data?.attachments.some((file) => file.status === "processing") ? 5_000 : false,
    },
  );
}
