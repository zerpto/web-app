"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { useParty } from "@/components/finance/lookups";
import { Alert } from "@/components/ui/alert";
import { buttonStyles } from "@/components/ui/button";
import { Section } from "@/components/ui/detail";
import { PageContainer, PageHeader, QueryError } from "@/components/ui/page";
import { useCrumbs } from "@/lib/breadcrumbs";
import { DOCS } from "@/lib/finance";
import { FULFIL, useGoodsReceipt } from "@/lib/fulfilment";
import { ReceiptDetail } from "./receipt-detail";
import { ReceiptForm } from "./receipt-form";

/** /purchases/vendors/[id]/receipts: new goods receipt, the order picker scoped to this vendor. */
export function VendorReceiptPage({ vendorId }: { vendorId: string }) {
  const tc = useTranslations("common");
  const tv = useTranslations("parties.vendorPage");
  const c = useCrumbs();
  const query = useParty("ap", vendorId);
  const vendorHref = `${DOCS.ap.partiesHref}/${encodeURIComponent(vendorId)}`;
  useBreadcrumbTrail([
    ...c.nav(DOCS.ap.partiesHref),
    { label: query.data?.name ?? "…", href: vendorHref },
    { label: tv("tabs.receipts"), href: `${vendorHref}?tab=receipts` },
    { label: tc("new") },
  ]);

  if (query.isPending)
    return <div aria-busy="true" className="h-96 animate-pulse bg-zinc-100 dark:bg-white/5" />;
  if (query.isError) {
    return (
      <PageContainer>
        <Section>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </Section>
      </PageContainer>
    );
  }

  return (
    <ReceiptForm
      vendorId={vendorId}
      savedHref={(receiptId) => `${vendorHref}/receipts/${encodeURIComponent(receiptId)}`}
    />
  );
}

/** /purchases/vendors/[id]/receipts/[receiptId]: the regular receipt page, reached from a vendor. */
export function VendorReceiptDetail({
  vendorId,
  receiptId,
}: {
  vendorId: string;
  receiptId: string;
}) {
  const c = useCrumbs();
  const vendorHref = `${DOCS.ap.partiesHref}/${encodeURIComponent(vendorId)}`;
  const vendor = useParty("ap", vendorId);
  const receipt = useGoodsReceipt(receiptId);
  useBreadcrumbTrail([
    ...c.nav(DOCS.ap.partiesHref),
    { label: vendor.data?.name ?? "…", href: `${vendorHref}?tab=receipts` },
    { label: receipt.data?.number ?? receiptId },
  ]);
  return (
    <ReceiptDetail
      id={receiptId}
      editHref={`${vendorHref}/receipts/${encodeURIComponent(receiptId)}/edit`}
    />
  );
}

/** /purchases/receipts/[id]: the same receipt page, reached from the global receipts list. */
export function ReceiptPage({ receiptId }: { receiptId: string }) {
  const c = useCrumbs();
  const receipt = useGoodsReceipt(receiptId);
  useBreadcrumbTrail([
    ...c.menu(FULFIL.receipt.href),
    { label: receipt.data?.number ?? receiptId },
  ]);
  return <ReceiptDetail id={receiptId} />;
}

/**
 * The edit page of a draft receipt: the create form, prefilled. Only a draft can change; a posted
 * or cancelled receipt says so instead of showing the form.
 */
function ReceiptEdit({
  receiptId,
  vendorId,
  savedHref,
}: {
  receiptId: string;
  vendorId?: string;
  savedHref: (id: string) => string;
}) {
  const t = useTranslations("fulfilment");
  const tc = useTranslations("common");
  const tv = useTranslations("orders.status");
  const query = useGoodsReceipt(receiptId);

  if (query.isPending)
    return <div aria-busy="true" className="h-96 animate-pulse bg-zinc-100 dark:bg-white/5" />;
  if (query.isError) {
    return (
      <PageContainer>
        <Section>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </Section>
      </PageContainer>
    );
  }
  const receipt = query.data;
  if (receipt.status !== "draft") {
    return (
      <PageContainer>
        <PageHeader title={receipt.number} />
        <Alert tone="info">{t("notEditable", { status: tv(receipt.status).toLowerCase() })}</Alert>
        <Link href={savedHref(receipt.id)} className={buttonStyles("secondary")}>
          {tc("back")}
        </Link>
      </PageContainer>
    );
  }
  return <ReceiptForm receipt={receipt} vendorId={vendorId} savedHref={savedHref} />;
}

/** /purchases/vendors/[id]/receipts/[receiptId]/edit */
export function VendorReceiptEdit({
  vendorId,
  receiptId,
}: {
  vendorId: string;
  receiptId: string;
}) {
  const tc = useTranslations("common");
  const c = useCrumbs();
  const vendor = useParty("ap", vendorId);
  const receipt = useGoodsReceipt(receiptId);
  const vendorHref = `${DOCS.ap.partiesHref}/${encodeURIComponent(vendorId)}`;
  const receiptHref = (id: string) => `${vendorHref}/receipts/${encodeURIComponent(id)}`;
  useBreadcrumbTrail([
    ...c.nav(DOCS.ap.partiesHref),
    { label: vendor.data?.name ?? "…", href: `${vendorHref}?tab=receipts` },
    { label: receipt.data?.number ?? receiptId, href: receiptHref(receiptId) },
    { label: tc("edit") },
  ]);
  return <ReceiptEdit receiptId={receiptId} vendorId={vendorId} savedHref={receiptHref} />;
}

/** /purchases/receipts/[id]/edit */
export function ReceiptEditPage({ receiptId }: { receiptId: string }) {
  const tc = useTranslations("common");
  const c = useCrumbs();
  const receipt = useGoodsReceipt(receiptId);
  const receiptHref = (id: string) => `${FULFIL.receipt.href}/${encodeURIComponent(id)}`;
  useBreadcrumbTrail([
    ...c.menu(FULFIL.receipt.href),
    { label: receipt.data?.number ?? receiptId, href: receiptHref(receiptId) },
    { label: tc("edit") },
  ]);
  return <ReceiptEdit receiptId={receiptId} savedHref={receiptHref} />;
}
