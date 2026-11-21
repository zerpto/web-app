import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";

/** GET /v1/master/currencies: a short list the API returns in one piece (no paging). */
export function useCurrencies() {
  const query = useApiQuery(
    "/v1/master/currencies",
    {},
    () => sdk.taxAndCurrencies.listCurrencies(),
    {
      staleTime: 10 * 60_000,
    },
  );
  return { ...query, rows: query.data?.data ?? [] };
}
