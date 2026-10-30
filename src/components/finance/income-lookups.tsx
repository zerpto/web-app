"use client";

import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";

/** One income entry by id. */
export function useIncome(id: string | undefined) {
  return useApiQuery(
    "/v1/income/{id}",
    { id: id ?? "" },
    (request) => sdk.income.getIncome(request),
    { enabled: Boolean(id) },
  );
}
