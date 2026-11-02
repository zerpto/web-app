"use client";

import { DocumentTextIcon, PlusIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/ui/data-table";
import { Section } from "@/components/ui/detail";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useCursorList } from "@/lib/api/use-cursor-list";
import {
  type AnyInvoice,
  DOCS,
  type DocKind,
  type InvoiceStatus,
  isOverdue,
  partyIdOf,
} from "@/lib/finance";
import { today, useFormatDay, useFormatMoney } from "@/lib/format";
import { useDebouncedValue } from "@/lib/use-debounced-value";
import { useUrlParam, useUrlSearch } from "@/lib/use-url-state";
import { PartyName } from "./lookups";
import { PartyField } from "./party-field";
import { DocStatusBadge } from "./status-badges";

const STATUSES: InvoiceStatus[] = ["draft", "posted", "partially_paid", "paid", "void"];

/** /v1/ar/invoices and /v1/ap/invoices: the document list. */
export function InvoicesPage({ kind }: { kind: DocKind }) {
  const t = useTranslations("documents");
  const tc = useTranslations("common");
  const tf = useTranslations("finance.docStatus");
  const doc = DOCS[kind];
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const [status, setStatus] = useUrlParam<InvoiceStatus | "all">("status", "all", [
    "all",
    ...STATUSES,
  ]);
  const [party, setParty] = useUrlParam(doc.partyParam, "");
  const [query, setQuery] = useUrlSearch();
  const q = useDebouncedValue(query.trim());
  const now = today();

  const filters = {
    ...(q && { q }),
    ...(status !== "all" && { status }),
    ...(party && { [kind === "ar" ? "customerId" : "vendorId"]: party }),
  };
  const list = useCursorList(doc.invoicesPath, { filters: filters as never });

  const columns: Column<AnyInvoice>[] = [
    {
      id: "number",
      header: t(`number.${kind}`),
      cell: (invoice) => (
        <div className="min-w-0">
          <Link
            href={`${doc.invoicesHref}/${encodeURIComponent(invoice.id)}`}
            className="hover:text-brand-700 focus-visible:outline-brand-600 dark:hover:text-brand-400 font-medium text-zinc-900 hover:underline focus-visible:outline-2 dark:text-white"
          >
            {invoice.number}
          </Link>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            <PartyName kind={kind} id={partyIdOf(invoice)} />
          </p>
        </div>
      ),
    },
    {
      id: "date",
      header: t("invoiceDate"),
      hideBelow: "xl",
      cell: (invoice) => formatDay(invoice.invoiceDate),
    },
    {
      id: "due",
      header: t("dueDate"),
      hideBelow: "md",
      cell: (invoice) => (
        <span className="flex items-center gap-2">
          {formatDay(invoice.dueDate)}
          {isOverdue(invoice, now) && <Badge tone="warning">{t("overdue")}</Badge>}
        </span>
      ),
    },
    {
      id: "total",
      header: t("total"),
      align: "right",
      cell: (invoice) => (
        <span className="font-medium text-zinc-900 dark:text-white">
          {formatMoney(invoice.total, invoice.currency)}
        </span>
      ),
    },
    {
      id: "due-amount",
      header: t("amountDue"),
      align: "right",
      hideBelow: "md",
      cell: (invoice) =>
        invoice.status === "draft" || invoice.status === "void"
          ? "—"
          : formatMoney(invoice.amountDue, invoice.currency),
    },
    {
      id: "status",
      header: t("status"),
      cell: (invoice) => <DocStatusBadge status={invoice.status} />,
    },
  ];

  const createButton = (
    <Link
      href={`${doc.invoicesHref}/new${party ? `?${doc.partyParam}=${party}` : ""}`}
      className={buttonStyles("primary")}
    >
      <PlusIcon aria-hidden="true" className="size-5" />
      {t(`create.${kind}`)}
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
            rowKey={(invoice) => invoice.id}
            filtered={status !== "all" || Boolean(party) || Boolean(q)}
            isSearchable
            searchValue={query}
            onSearchChange={setQuery}
            filters={
              <>
                <SegmentedControl
                  label={t("status")}
                  size="sm"
                  value={status}
                  onChange={setStatus}
                  options={[
                    { value: "all", label: tc("all") },
                    ...STATUSES.map((value) => ({ value, label: tf(value) })),
                  ]}
                />
                <div className="w-full sm:w-64">
                  <PartyField
                    kind={kind}
                    value={party}
                    onChange={setParty}
                    label={t(`party.${kind}`)}
                    anyLabel={t(`anyParty.${kind}`)}
                    compact
                  />
                </div>
              </>
            }
            empty={
              <EmptyState
                icon={DocumentTextIcon}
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
