"use client";

import { useTranslations } from "next-intl";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { sdk } from "@/lib/api/sdk";
import { useApiQuery } from "@/lib/api/query";
import { useCrumbs } from "@/lib/breadcrumbs";
import { DOCS } from "@/lib/finance";
import { useFormatMoney } from "@/lib/format";
import { InvoiceDetail } from "./invoice-detail";
import { InvoiceForm } from "./invoice-form";
import { useInvoice, useParty } from "./lookups";
import { PaymentDetail } from "./payment-detail";
import { PaymentForm } from "./payment-form";

/** /purchases/vendors/[id]/bills/[billId]: the regular bill page, reached from a vendor. */
export function VendorBillDetail({ vendorId, billId }: { vendorId: string; billId: string }) {
  const c = useCrumbs();
  const vendorHref = `${DOCS.ap.partiesHref}/${encodeURIComponent(vendorId)}`;
  const vendor = useParty("ap", vendorId);
  const bill = useInvoice("ap", billId);
  useBreadcrumbTrail([
    ...c.nav(DOCS.ap.partiesHref),
    { label: vendor.data?.name ?? "…", href: `${vendorHref}?tab=bills` },
    { label: bill.data?.number ?? billId },
  ]);
  return (
    <InvoiceDetail
      kind="ap"
      id={billId}
      paymentHref={`${vendorHref}/payments?invoice=${encodeURIComponent(billId)}`}
    />
  );
}

/** /purchases/vendors/[id]/payments/[paymentId]: the regular payment page, reached from a vendor. */
export function VendorPaymentDetail({
  vendorId,
  paymentId,
}: {
  vendorId: string;
  paymentId: string;
}) {
  const t = useTranslations("payments");
  const formatMoney = useFormatMoney();
  const c = useCrumbs();
  const vendorHref = `${DOCS.ap.partiesHref}/${encodeURIComponent(vendorId)}`;
  const vendor = useParty("ap", vendorId);
  // A payment has no number: it is named by its amount, as on its own page (same cache entry).
  const payment = useApiQuery("/v1/ap/payments/{id}", { id: paymentId }, (request) =>
    sdk.apPayments.getApPayment(request),
  );
  useBreadcrumbTrail([
    ...c.nav(DOCS.ap.partiesHref),
    { label: vendor.data?.name ?? "…", href: `${vendorHref}?tab=payments` },
    {
      label: payment.data
        ? t("detailTitle", { amount: formatMoney(payment.data.amount, payment.data.currency) })
        : "…",
    },
  ]);
  return <PaymentDetail kind="ap" id={paymentId} />;
}

/** /purchases/vendors/[id]/bills: the new bill form for this vendor, who is locked in. */
export function VendorBillNew({ vendorId }: { vendorId: string }) {
  const tc = useTranslations("common");
  const tv = useTranslations("parties.vendorPage");
  const c = useCrumbs();
  const vendorHref = `${DOCS.ap.partiesHref}/${encodeURIComponent(vendorId)}`;
  const vendor = useParty("ap", vendorId);
  useBreadcrumbTrail([
    ...c.nav(DOCS.ap.partiesHref),
    { label: vendor.data?.name ?? "…", href: vendorHref },
    { label: tv("tabs.bills"), href: `${vendorHref}?tab=bills` },
    { label: tc("new") },
  ]);
  return (
    <InvoiceForm
      kind="ap"
      presetParty={vendorId}
      lockParty
      backHref={`${vendorHref}?tab=bills`}
      savedHref={(id) => `${vendorHref}/bills/${encodeURIComponent(id)}`}
    />
  );
}

/**
 * /purchases/vendors/[id]/payments: the record-payment form for this vendor, who is locked in.
 * `?invoice=` (from a bill's "Record payment") prefills the bill and its amount due.
 */
export function VendorPaymentNew({
  vendorId,
  invoiceId,
}: {
  vendorId: string;
  invoiceId?: string;
}) {
  const tc = useTranslations("common");
  const tv = useTranslations("parties.vendorPage");
  const c = useCrumbs();
  const vendorHref = `${DOCS.ap.partiesHref}/${encodeURIComponent(vendorId)}`;
  const vendor = useParty("ap", vendorId);
  useBreadcrumbTrail([
    ...c.nav(DOCS.ap.partiesHref),
    { label: vendor.data?.name ?? "…", href: vendorHref },
    { label: tv("tabs.payments"), href: `${vendorHref}?tab=payments` },
    { label: tc("new") },
  ]);
  return (
    <PaymentForm
      kind="ap"
      presetParty={vendorId}
      presetInvoice={invoiceId}
      lockParty
      backHref={
        invoiceId
          ? `${vendorHref}/bills/${encodeURIComponent(invoiceId)}`
          : `${vendorHref}?tab=payments`
      }
      savedHref={(id) => `${vendorHref}/payments/${encodeURIComponent(id)}`}
    />
  );
}
