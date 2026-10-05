"use client";

import { BanknotesIcon, PlusIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { EmptyState, PageHeader } from "@/components/ui/page";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { type AnyPayment, DOCS, type DocKind, partyIdOf } from "@/lib/finance";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { PartyName } from "./lookups";
import { PartyField } from "./party-field";

/** /v1/ar/payments and /v1/ap/payments. */
export function PaymentsPage({ kind, initialParty = "" }: { kind: DocKind; initialParty?: string }) {
  const t = useTranslations("payments");
  const doc = DOCS[kind];
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const [party, setParty] = useState(initialParty);
  const td = useTranslations("documents");

  const list = useCursorList(doc.paymentsPath, {
    filters: (party ? { [kind === "ar" ? "customer_id" : "vendor_id"]: party } : {}) as never,
  });

  const columns: Column<AnyPayment>[] = [
    {
      id: "date",
      header: t("date"),
      cell: (payment) => (
        <div className="min-w-0">
          <Link
            href={`${doc.paymentsHref}/${encodeURIComponent(payment.id)}`}
            className="font-medium text-zinc-900 hover:text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-white dark:hover:text-brand-400"
          >
            {formatDay(payment.payment_date)}
          </Link>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            <PartyName kind={kind} id={partyIdOf(payment)} />
          </p>
        </div>
      ),
    },
    {
      id: "method",
      header: t("method"),
      hideBelow: "md",
      cell: (payment) => (payment.method ? <Badge>{t(`methods.${payment.method}`)}</Badge> : "—"),
    },
    {
      id: "reference",
      header: t("reference"),
      hideBelow: "lg",
      cell: (payment) => <span className="text-zinc-600 dark:text-zinc-300">{payment.reference ?? "—"}</span>,
    },
    {
      id: "amount",
      header: t("amount"),
      align: "right",
      cell: (payment) => (
        <span className="font-medium text-zinc-900 dark:text-white">{formatMoney(payment.amount, payment.currency)}</span>
      ),
    },
    {
      id: "applied",
      header: t("applied"),
      hideBelow: "md",
      cell: (payment) => (
        <span className="text-zinc-600 dark:text-zinc-300">
          {t("allocationsCount", { count: payment.allocations.length })}
        </span>
      ),
    },
  ];

  const createButton = (
    <Link href={`${doc.paymentsHref}/new`} className={buttonStyles("primary")}>
      <PlusIcon aria-hidden="true" className="size-5" />
      {t("create")}
    </Link>
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t(`title.${kind}`)} description={t(`description.${kind}`)} actions={createButton} />
      <div className="w-full sm:max-w-xs">
        <PartyField kind={kind} value={party} onChange={setParty} label={t(`party.${kind}`)} anyLabel={td(`anyParty.${kind}`)} />
      </div>
      <DataTable
        list={list}
        columns={columns}
        rowKey={(payment) => payment.id}
        filtered={Boolean(party)}
        empty={
          <EmptyState icon={BanknotesIcon} title={t(`empty.${kind}`)} description={t(`emptyBody.${kind}`)} action={createButton} />
        }
      />
    </div>
  );
}
