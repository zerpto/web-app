"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { BackLink } from "@/components/ui/back-link";
import { Badge } from "@/components/ui/badge";
import { Card, QueryError } from "@/components/ui/page";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { accountLabel, DOCS, type DocKind, dec, useAccounts } from "@/lib/finance";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useInvoice, useParty } from "./lookups";

/** One payment with the documents it was applied to. */
export function PaymentDetail({ kind, id }: { kind: DocKind; id: string }) {
  const t = useTranslations("payments");
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const doc = DOCS[kind];
  const { byId: accounts } = useAccounts();
  const ar = useApiQuery("/v1/ar/payments/{id}", { id }, (request) => sdk.receivable.getArPayment(request), { enabled: kind === "ar" });
  const ap = useApiQuery("/v1/ap/payments/{id}", { id }, (request) => sdk.apPayments.getApPayment(request), { enabled: kind === "ap" });
  const query = kind === "ar" ? ar : ap;
  const payment = query.data;
  const party = useParty(kind, payment ? ("customerId" in payment ? payment.customerId : payment.vendorId) : undefined);

  if (query.isPending) return <div aria-busy="true" className="h-80 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5" />;
  if (query.isError) {
    return (
      <div className="space-y-6">
        <BackLink href={doc.paymentsHref}>{t(`backTo.${kind}`)}</BackLink>
        <Card>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </Card>
      </div>
    );
  }
  const data = query.data!;
  const applied = data.allocations.reduce((sum, a) => sum.plus(dec(a.amount)), dec(0));
  const unapplied = dec(data.amount).minus(applied);
  const bank = accounts.get(data.bankAccountId ?? "");

  return (
    <div className="space-y-6">
      <BackLink href={doc.paymentsHref}>{t(`backTo.${kind}`)}</BackLink>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">
          {t("detailTitle", { amount: formatMoney(data.amount, data.currency) })}
        </h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          {party.data?.name ?? "…"} · {formatDay(data.paymentDate)}
        </p>
      </div>

      <Card className="overflow-hidden">
        <dl className="grid gap-6 p-6 sm:grid-cols-2 sm:p-8 lg:grid-cols-4">
          <Meta label={t("method")}>{data.method ? <Badge>{t(`methods.${data.method}`)}</Badge> : "—"}</Meta>
          <Meta label={t("reference")}>{data.reference ?? "—"}</Meta>
          <Meta label={t(`depositAccount.${kind}`)}>{bank ? accountLabel(bank) : "—"}</Meta>
          <Meta label={t("journalEntry")}>
            {data.journalEntryId ? (
              <Link
                href={`/accounting/journal/${encodeURIComponent(data.journalEntryId)}`}
                className="text-brand-700 hover:underline dark:text-brand-400"
              >
                {t("viewJournal")}
              </Link>
            ) : (
              "—"
            )}
          </Meta>
        </dl>

        <div className="border-t border-zinc-200 dark:border-white/10">
          <h2 className="px-6 pt-5 text-sm font-semibold text-zinc-900 sm:px-8 dark:text-white">{t("appliedTo")}</h2>
          {data.allocations.length === 0 ? (
            <p className="px-6 py-5 text-sm text-zinc-500 sm:px-8 dark:text-zinc-400">{t("nothingApplied")}</p>
          ) : (
            <ul className="mt-3 divide-y divide-zinc-200 dark:divide-white/10">
              {data.allocations.map((allocation) => (
                <AllocationRow key={allocation.invoiceId} kind={kind} allocation={allocation} currency={data.currency} />
              ))}
            </ul>
          )}
          {unapplied.gt(0) && (
            <p className="border-t border-zinc-200 px-6 py-4 text-sm text-zinc-600 sm:px-8 dark:border-white/10 dark:text-zinc-400">
              {t("unapplied", { amount: formatMoney(unapplied, data.currency) })} · {t("unappliedNote")}
            </p>
          )}
        </div>
      </Card>
    </div>
  );
}

function AllocationRow({
  kind,
  allocation,
  currency,
}: {
  kind: DocKind;
  allocation: { invoiceId: string; amount: string };
  currency: string;
}) {
  const formatMoney = useFormatMoney();
  const invoice = useInvoice(kind, allocation.invoiceId);
  return (
    <li className="flex items-center justify-between gap-4 px-6 py-3.5 text-sm sm:px-8">
      <Link
        href={`${DOCS[kind].invoicesHref}/${encodeURIComponent(allocation.invoiceId)}`}
        className="font-medium text-zinc-900 hover:text-brand-700 hover:underline dark:text-white dark:hover:text-brand-400"
      >
        {invoice.data?.number ?? allocation.invoiceId}
      </Link>
      <span className="font-medium text-zinc-900 tabular-nums dark:text-white">{formatMoney(allocation.amount, currency)}</span>
    </li>
  );
}

function Meta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-zinc-500 dark:text-zinc-400">{label}</dt>
      <dd className="mt-0.5 font-medium text-zinc-900 dark:text-white">{children}</dd>
    </div>
  );
}
