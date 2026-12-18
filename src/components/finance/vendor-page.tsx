"use client";

import { ArchiveBoxIcon, DocumentPlusIcon, PencilSquareIcon } from "@heroicons/react/20/solid";
import { BanknotesIcon, DocumentTextIcon, InboxArrowDownIcon } from "@heroicons/react/24/outline";
import type { GoodsReceipt } from "@zerpto/sdk";
import { useTranslations } from "next-intl";
import { Suspense, useState } from "react";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { OrderNumbers } from "@/components/orders/fulfilment";
import { BillingBadge, PostStatusBadge } from "@/components/orders/status-badges";
import { TextLink } from "@/components/ui/text-link";
import { SearchField } from "@/components/ui/search-field";
import { Button, ButtonGroup } from "@/components/ui/button";
import { Can } from "@/components/ui/can";
import { type Column, DataTable } from "@/components/ui/data-table";
import { Section } from "@/components/ui/detail";
import { EmptyState, PageContainer, PageHeader } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { DOCS } from "@/lib/finance";
import { useFormatDay } from "@/lib/format";
import { useUrlParam, useUrlSearch } from "@/lib/use-url-state";
import { useParty } from "./lookups";
import { ArchiveDialog } from "./parties-page";
import { isPageEnabled } from "@/lib/enabled-pages";
import { PartyInsights } from "./party-insights";
import {
  InvoicesTab,
  PartyInfoBand,
  PartyPageState,
  PartyTabs,
  PaymentsTab,
} from "./party-page-parts";

const doc = DOCS.ap;

/**
 * A vendor's own page: who they are on top, and everything bought from them in tabs (goods
 * receipts, bills, payments). The tab is kept in the URL (`?tab=bills`) so a link
 * opens on it; only the open tab loads its list.
 */
export function VendorPage({ vendorId }: { vendorId: string }) {
  const tv = useTranslations("parties.vendorPage");
  const tc = useTranslations("common");
  const t = useTranslations("shell");
  const query = useParty("ap", vendorId);
  const [archiving, setArchiving] = useState(false);
  useBreadcrumbTrail([
    { label: t("nav.vendors"), href: doc.partiesHref },
    { label: query.data?.name ?? vendorId },
  ]);

  if (!query.data) return <PartyPageState query={query} />;

  const vendor = query.data;
  const archived = vendor.status === "archived";
  return (
    <PageContainer>
      <PageHeader
        title={vendor.name}
        // icon={BeakerIcon}
        description={vendor.code}
        actions={
          <div className="flex flex-wrap gap-3">
            <ButtonGroup>
              <TextLink
                href={`${doc.partiesHref}/${encodeURIComponent(vendorId)}/edit?from=detail`}
                variant="secondary"
              >
                <PencilSquareIcon aria-hidden="true" className="size-5" />
                {tc("edit")}
              </TextLink>
              {!archived && (
                <Can>
                  <Button variant="secondary" onClick={() => setArchiving(true)}>
                    <ArchiveBoxIcon aria-hidden="true" className="size-5" />
                    {tc("archive")}
                  </Button>
                </Can>
              )}
            </ButtonGroup>
            {!archived && isPageEnabled(doc.invoicesHref) && (
              <ButtonGroup>
                <TextLink
                  href={`${doc.partiesHref}/${encodeURIComponent(vendorId)}/bills`}
                  variant="secondary"
                >
                  <DocumentPlusIcon aria-hidden="true" className="size-5" />
                  {tv("newBill")}
                </TextLink>
              </ButtonGroup>
            )}
          </div>
        }
      />

      <Section.Wrapper>
        <Section>
          <PartyInfoBand party={vendor} />
        </Section>

        <Section>
          <PartyInsights kind="ap" partyId={vendorId} />
        </Section>

        <Suspense>
          <PartyTabs
            tabs={[
              {
                id: "receipts",
                href: "/purchases/receipts",
                label: tv("tabs.receipts"),
                icon: InboxArrowDownIcon,
                panel: <ReceiptsTab vendorId={vendorId} archived={archived} />,
              },
              {
                id: "bills",
                href: "/purchases/bills",
                label: tv("tabs.bills"),
                icon: DocumentTextIcon,
                panel: <InvoicesTab kind="ap" partyId={vendorId} archived={archived} />,
              },
              {
                id: "payments",
                href: "/purchases/payments",
                label: tv("tabs.payments"),
                icon: BanknotesIcon,
                panel: <PaymentsTab kind="ap" partyId={vendorId} archived={archived} />,
              },
            ]}
          />
        </Suspense>
      </Section.Wrapper>

      <div>
        <ArchiveDialog
          kind="ap"
          party={archiving ? vendor : null}
          onClose={() => setArchiving(false)}
        />
      </div>
    </PageContainer>
  );
}

function ReceiptsTab({ vendorId, archived }: { vendorId: string; archived: boolean }) {
  const t = useTranslations("fulfilment");
  const tv = useTranslations("parties.vendorPage");
  const formatDay = useFormatDay();
  const tc = useTranslations("common");
  const [status, setStatus] = useUrlParam<"all" | "draft" | "posted">("receipts_status", "all", [
    "all",
    "draft",
    "posted",
  ]);
  const [query, setQuery] = useUrlSearch("receipts_q");
  const list = useCursorList("/v1/purchasing/receipts", {
    filters: { vendorId, ...(status !== "all" && { status }) } as never,
  });
  // The list endpoint has no text search yet: filter the loaded rows by number.
  const needle = query.trim().toLowerCase();
  const rows = needle
    ? list.rows.filter((receipt) => receipt.number.toLowerCase().includes(needle))
    : list.rows;
  const shown = { ...list, rows };
  const columns: Column<GoodsReceipt>[] = [
    {
      id: "number",
      header: t("number.receipt"),
      cell: (receipt) => (
        <TextLink
          href={`${doc.partiesHref}/${encodeURIComponent(vendorId)}/receipts/${encodeURIComponent(receipt.id)}`}
        >
          {receipt.number}
        </TextLink>
      ),
    },
    {
      id: "order",
      header: t("order.receipt"),
      hideBelow: "sm",
      cell: (receipt) => <OrderNumbers kind="receipt" ids={receipt.purchaseOrderIds} />,
    },
    {
      id: "date",
      header: t("date"),
      hideBelow: "md",
      cell: (receipt) => formatDay(receipt.receivedDate),
    },
    {
      id: "status",
      header: t("status"),
      cell: (receipt) => <PostStatusBadge status={receipt.status} />,
    },
    {
      id: "billing",
      header: t("billingStatus"),
      hideBelow: "md",
      cell: (receipt) =>
        receipt.status === "posted" ? <BillingBadge status={receipt.billingStatus} /> : "—",
    },
    {
      id: "bill",
      header: t("viewBill"),
      srOnly: true,
      align: "right",
      cell: (receipt) =>
        receipt.billId ? (
          <TextLink href={`${doc.invoicesHref}/${encodeURIComponent(receipt.billId)}`}>
            {t("viewBill")}
          </TextLink>
        ) : null,
    },
  ];
  const newReceiptHref = `${doc.partiesHref}/${encodeURIComponent(vendorId)}/receipts`;
  return (
    <>
      <DataTable
        list={shown}
        columns={columns}
        rowKey={(receipt) => receipt.id}
        filtered={status !== "all" || needle !== ""}
        search={
          <SearchField
            label={tv("searchReceipts")}
            placeholder={tv("searchReceipts")}
            value={query}
            onChange={setQuery}
          />
        }
        actions={
          archived ? undefined : (
            <TextLink href={newReceiptHref} variant="primary">
              <InboxArrowDownIcon aria-hidden="true" className="size-5" />
              {tv("receiveGoods")}
            </TextLink>
          )
        }
        filters={
          <SegmentedControl
            label={t("status")}
            size="sm"
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: tc("all") },
              { value: "draft", label: t("draft") },
              { value: "posted", label: t("posted") },
            ]}
          />
        }
        empty={
          <EmptyState
            icon={InboxArrowDownIcon}
            title={tv("emptyReceipts")}
            description={tv("emptyReceiptsBody")}
            action={
              archived ? undefined : (
                <TextLink href={newReceiptHref} variant="primary">
                  <InboxArrowDownIcon aria-hidden="true" className="size-5" />
                  {tv("receiveGoods")}
                </TextLink>
              )
            }
          />
        }
      />
    </>
  );
}
