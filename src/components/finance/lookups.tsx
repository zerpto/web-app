"use client";

import { useTranslations } from "next-intl";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import type { DocKind } from "@/lib/finance";

/** One customer or vendor by id (cached, so lists don't refetch the same party per row). */
export function useParty(kind: DocKind, id: string | undefined) {
  const customer = useApiQuery(
    "/v1/customers/{id}",
    { id: id ?? "" },
    (request) => sdk.customers.getCustomer(request),
    { enabled: kind === "ar" && Boolean(id), staleTime: 5 * 60_000 },
  );
  const vendor = useApiQuery(
    "/v1/vendors/{id}",
    { id: id ?? "" },
    (request) => sdk.vendors.getVendor(request),
    { enabled: kind === "ap" && Boolean(id), staleTime: 5 * 60_000 },
  );
  return kind === "ar" ? customer : vendor;
}

/** Resolves a customer/vendor id to its name. */
export function PartyName({ kind, id }: { kind: DocKind; id: string }) {
  const t = useTranslations("common");
  const query = useParty(kind, id);
  if (query.data) return <>{query.data.name}</>;
  if (query.isError) return <span className="text-zinc-400">{t("unknown")}</span>;
  return (
    <span className="inline-block h-3.5 w-24 animate-pulse rounded bg-zinc-200 align-middle dark:bg-white/10" />
  );
}

/** One AR invoice or AP bill by id. */
export function useInvoice(kind: DocKind, id: string | undefined) {
  const ar = useApiQuery(
    "/v1/ar/invoices/{id}",
    { id: id ?? "" },
    (request) => sdk.customerInvoices.getArInvoice(request),
    { enabled: kind === "ar" && Boolean(id) },
  );
  const ap = useApiQuery(
    "/v1/ap/invoices/{id}",
    { id: id ?? "" },
    (request) => sdk.apInvoices.getApInvoice(request),
    { enabled: kind === "ap" && Boolean(id) },
  );
  return kind === "ar" ? ar : ap;
}

/** One AP bill by id (typed as a bill, unlike the shared `useInvoice`). */
export function useBill(id: string | undefined) {
  return useApiQuery(
    "/v1/ap/invoices/{id}",
    { id: id ?? "" },
    (request) => sdk.apInvoices.getApInvoice(request),
    { enabled: Boolean(id) },
  );
}
