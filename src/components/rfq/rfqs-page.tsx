"use client";

import { DocumentMagnifyingGlassIcon, PlusIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { PartyName } from "@/components/finance/lookups";
import { PartyField } from "@/components/finance/party-field";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Section } from "@/components/ui/detail";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextLink } from "@/components/ui/text-link";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useFormatDay } from "@/lib/format";
import { RFQ_HREF, RFQ_STATUSES, type Rfq, type RfqStatus } from "@/lib/rfq";
import { useUrlParam } from "@/lib/use-url-state";
import { RfqStatusBadge } from "./status-badge";

/** /v1/purchasing/rfqs: requests for quotation sent to several vendors. */
export function RfqsPage() {
  const t = useTranslations("rfq");
  const tc = useTranslations("common");
  const formatDay = useFormatDay();
  const [status, setStatus] = useUrlParam<RfqStatus | "all">("status", "all", [
    "all",
    ...RFQ_STATUSES,
  ]);
  const [vendor, setVendor] = useUrlParam("vendor", "");

  const list = useCursorList("/v1/purchasing/rfqs", {
    filters: {
      ...(status !== "all" && { status }),
      ...(vendor && { vendorId: vendor }),
    },
  });

  const columns: Column<Rfq>[] = [
    {
      id: "number",
      header: t("number"),
      cell: (rfq) => (
        <div className="min-w-0">
          <TextLink
            href={`${RFQ_HREF}/${encodeURIComponent(rfq.id)}`}
            className="block truncate font-medium"
          >
            {rfq.number}
          </TextLink>
          {/* Below `lg` the vendors column is hidden, so the first one shows here. */}
          <p className="truncate text-xs text-zinc-500 lg:hidden dark:text-zinc-400">
            {t("vendorCount", { count: rfq.vendorIds.length })} ·{" "}
            {t("quoteCount", { count: rfq.quotes.length })}
          </p>
        </div>
      ),
    },
    {
      id: "vendors",
      header: t("vendors"),
      hideBelow: "lg",
      cell: (rfq) => (
        <span className="block max-w-xs truncate text-zinc-600 dark:text-zinc-300">
          {rfq.vendorIds.length === 1 ? (
            <PartyName kind="ap" id={rfq.vendorIds[0]} />
          ) : (
            t("vendorCount", { count: rfq.vendorIds.length })
          )}
        </span>
      ),
    },
    {
      id: "date",
      header: t("rfqDate"),
      hideBelow: "lg",
      cell: (rfq) => formatDay(rfq.rfqDate),
    },
    {
      id: "replyBy",
      header: t("replyBy"),
      hideBelow: "md",
      cell: (rfq) => formatDay(rfq.replyBy),
    },
    {
      id: "quotes",
      header: t("quotes"),
      align: "right",
      hideBelow: "lg",
      cell: (rfq) => `${rfq.quotes.length}/${rfq.vendorIds.length}`,
    },
    {
      id: "status",
      header: tc("status"),
      cell: (rfq) => <RfqStatusBadge status={rfq.status} />,
    },
  ];

  const createButton = (
    <TextLink href={`${RFQ_HREF}/new`} variant="primary">
      <PlusIcon aria-hidden="true" className="size-5" />
      {t("create")}
    </TextLink>
  );

  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} actions={createButton} />

      <Section.Wrapper>
        <Section>
          <DataTable
            list={list}
            columns={columns}
            rowKey={(rfq) => rfq.id}
            filtered={status !== "all" || Boolean(vendor)}
            filters={
              <>
                <SegmentedControl
                  label={tc("status")}
                  size="sm"
                  value={status}
                  onChange={setStatus}
                  options={[
                    { value: "all", label: tc("all") },
                    ...RFQ_STATUSES.map((value) => ({ value, label: t(`status.${value}`) })),
                  ]}
                />
                <div className="w-full sm:w-64">
                  <PartyField
                    kind="ap"
                    value={vendor}
                    onChange={setVendor}
                    label={t("vendor")}
                    anyLabel={t("anyVendor")}
                    compact
                  />
                </div>
              </>
            }
            empty={
              <EmptyState
                icon={DocumentMagnifyingGlassIcon}
                title={t("empty")}
                description={t("emptyBody")}
                action={createButton}
              />
            }
          />
        </Section>
      </Section.Wrapper>
    </PageContainer>
  );
}
