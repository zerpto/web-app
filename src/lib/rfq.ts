import type { Rfq } from "@zerpto/sdk";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";

export type { Rfq, RfqQuote, RfqComparison } from "@zerpto/sdk";

export const RFQ_STATUSES = ["draft", "sent", "awarded", "converted", "cancelled"] as const;
export type RfqStatus = (typeof RFQ_STATUSES)[number];

export const RFQ_HREF = "/purchases/rfqs";

/** One request for quotation by id: its lines, the vendors invited and every quote so far. */
export function useRfq(id: string | undefined) {
  return useApiQuery(
    "/v1/purchasing/rfqs/{id}",
    { id: id ?? "" },
    (request) => sdk.rfq.getRfq(request),
    { enabled: Boolean(id) },
  );
}

/** The quotes of a request lined up side by side. */
export function useRfqComparison(id: string | undefined) {
  return useApiQuery(
    "/v1/purchasing/rfqs/{id}/comparison",
    { id: id ?? "" },
    (request) => sdk.rfq.getRfqComparison(request),
    { enabled: Boolean(id) },
  );
}

/** Quotes can be recorded and changed while the request is out with the vendors. */
export const canQuote = (rfq: Pick<Rfq, "status">) => rfq.status === "sent";
