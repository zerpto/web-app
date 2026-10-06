"use client";

import { useTranslations } from "next-intl";
import { $api } from "@/lib/api/query";
import type { DocKind } from "@/lib/finance";

/** One customer or vendor by id (cached, so lists don't refetch the same party per row). */
export function useParty(kind: DocKind, id: string | undefined) {
  const customer = $api.useQuery(
    "get",
    "/v1/customers/{id}",
    { params: { path: { id: id ?? "" } } },
    { enabled: kind === "ar" && Boolean(id), staleTime: 5 * 60_000 },
  );
  const vendor = $api.useQuery(
    "get",
    "/v1/vendors/{id}",
    { params: { path: { id: id ?? "" } } },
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
  return <span className="inline-block h-3.5 w-24 animate-pulse rounded bg-zinc-200 align-middle dark:bg-white/10" />;
}

/** One AR invoice or AP bill by id. */
export function useInvoice(kind: DocKind, id: string | undefined) {
  const ar = $api.useQuery(
    "get",
    "/v1/ar/invoices/{id}",
    { params: { path: { id: id ?? "" } } },
    { enabled: kind === "ar" && Boolean(id) },
  );
  const ap = $api.useQuery(
    "get",
    "/v1/ap/invoices/{id}",
    { params: { path: { id: id ?? "" } } },
    { enabled: kind === "ap" && Boolean(id) },
  );
  return kind === "ar" ? ar : ap;
}

/** One AP bill by id (typed as a bill, unlike the shared `useInvoice`). */
export function useBill(id: string | undefined) {
  return $api.useQuery("get", "/v1/ap/invoices/{id}", { params: { path: { id: id ?? "" } } }, { enabled: Boolean(id) });
}
