"use client";

import { BanknotesIcon, PlusIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { SwitchField } from "@/components/ui/switch-field";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { type AnyPayment, DOCS, type DocKind, partyIdOf } from "@/lib/finance";
import { useFormatDay, useFormatMoney } from "@/lib/format";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useUrlFlag, useUrlParam, useUrlSearch } from "@/lib/use-url-state";
import { PartyName } from "./lookups";
import { PartyField } from "./party-field";
import { Section } from "@/components/ui/detail";

/** /v1/ar/payments and /v1/ap/payments. */
export function PaymentsPage({ kind }: { kind: DocKind }) {
  const t = useTranslations("payments");
  const doc = DOCS[kind];
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const [party, setParty] = useUrlParam(doc.partyParam, "");
  const [unallocatedOnly, setUnallocatedOnly] = useUrlFlag("unallocated");
  const [query, setQuery] = useUrlSearch();
  const q = useDebouncedValue(query.trim());
  const td = useTranslations("documents");

  const list = useCursorList(doc.paymentsPath, {
    filters: {
      ...(q && { q }),
      ...(party && { [kind === "ar" ? "customerId" : "vendorId"]: party }),
      ...(kind === "ap" && unallocatedOnly && { hasUnallocated: true }),
    } as never,
  });

  const columns: Column<AnyPayment>[] = [
    {
      id: "date",
      header: t("date"),
      cell: (payment) => (
        <div className="min-w-0">
          <Link
            href={`${doc.paymentsHref}/${encodeURIComponent(payment.id)}`}
            className="hover:text-brand-700 focus-visible:outline-brand-600 dark:hover:text-brand-400 font-medium text-zinc-900 hover:underline focus-visible:outline-2 dark:text-white"
          >
            {formatDay(payment.paymentDate)}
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
      cell: (payment) => (
        <span className="text-zinc-600 dark:text-zinc-300">{payment.reference ?? "—"}</span>
      ),
    },
    {
      id: "amount",
      header: t("amount"),
      align: "right",
      cell: (payment) => (
        <span className="font-medium text-zinc-900 dark:text-white">
          {formatMoney(payment.amount, payment.currency)}
        </span>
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
    ...(kind === "ap"
      ? [
          {
            id: "unallocated",
            header: t("unallocated"),
            align: "right" as const,
            hideBelow: "lg" as const,
            cell: (payment: AnyPayment) => {
              const left = "unallocatedAmount" in payment ? payment.unallocatedAmount : undefined;
              return left && Number(left) > 0 ? (
                <span className="font-medium text-amber-700 dark:text-amber-400">
                  {formatMoney(left, payment.currency)}
                </span>
              ) : (
                <span className="text-zinc-400">—</span>
              );
            },
          },
        ]
      : []),
  ];

  const createButton = (
    <Link href={`${doc.paymentsHref}/new`} className={buttonStyles("primary")}>
      <PlusIcon aria-hidden="true" className="size-5" />
      {t("create")}
    </Link>
  );

  return (
    <PageContainer>
      <PageHeader
        title={t(`title.${kind}`)}
        description={t(`description.${kind}`)}
        actions={createButton}
      />

      <Section.Wrapper>
        <Section>
          <DataTable
            list={list}
            columns={columns}
            rowKey={(payment) => payment.id}
            filtered={Boolean(party) || unallocatedOnly || Boolean(q)}
            isSearchable
            searchValue={query}
            onSearchChange={setQuery}
            filters={
              <>
                <div className="w-full sm:w-64">
                  <PartyField
                    kind={kind}
                    value={party}
                    onChange={setParty}
                    label={t(`party.${kind}`)}
                    anyLabel={td(`anyParty.${kind}`)}
                    compact
                  />
                </div>
                {kind === "ap" && (
                  <SwitchField
                    label={t("onlyUnallocated")}
                    checked={unallocatedOnly}
                    onChange={setUnallocatedOnly}
                  />
                )}
              </>
            }
            empty={
              <EmptyState
                icon={BanknotesIcon}
                title={t(`empty.${kind}`)}
                description={t(`emptyBody.${kind}`)}
                action={createButton}
              />
            }
          />
        </Section>
      </Section.Wrapper>
    </PageContainer>
  );
}
