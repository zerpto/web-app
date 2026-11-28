import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";

export type { Quotation } from "@zerpto/sdk";

export const QUOTATIONS_HREF = "/sales/quotations";

/** One quotation by id. */
export function useQuotation(id: string | undefined) {
  return useApiQuery(
    "/v1/sales/quotations/{id}",
    { id: id ?? "" },
    (request) => sdk.quotations.getQuotation(request),
    { enabled: Boolean(id) },
  );
}
