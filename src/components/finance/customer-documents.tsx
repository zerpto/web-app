"use client";

import { useTranslations } from "next-intl";
import { useBreadcrumbTrail } from "@/components/app/use-breadcrumbs";
import { DeliveryDetail } from "@/components/orders/delivery-detail";
import { OrderDetail } from "@/components/orders/order-detail";
import { useCrumbs } from "@/lib/breadcrumbs";
import { useOrder } from "@/lib/orders";
import { InvoiceDetail } from "./invoice-detail";
import { useInvoice, useParty } from "./lookups";
import { PaymentDetail } from "./payment-detail";

/** /sales/customers/[id]/orders/[orderId]: the regular sales order page, reached from a customer. */
export function CustomerOrderDetail({
  customerId,
  orderId,
}: {
  customerId: string;
  orderId: string;
}) {
  const tcu = useTranslations("parties.customerPage");
  const c = useCrumbs();
  const customerHref = `/sales/customers/${encodeURIComponent(customerId)}`;
  const customer = useParty("ar", customerId);
  const order = useOrder("sales_order", orderId);
  useBreadcrumbTrail([
    ...c.nav("/sales/customers"),
    { label: customer.data?.name ?? "…", href: customerHref },
    { label: tcu("tabs.orders"), href: `${customerHref}?tab=orders` },
    { label: order.data?.number ?? orderId },
  ]);
  return <OrderDetail kind="sales_order" id={orderId} />;
}

/** /sales/customers/[id]/deliveries/[deliveryId] */
export function CustomerDeliveryDetail({
  customerId,
  deliveryId,
}: {
  customerId: string;
  deliveryId: string;
}) {
  const tcu = useTranslations("parties.customerPage");
  const c = useCrumbs();
  const customerHref = `/sales/customers/${encodeURIComponent(customerId)}`;
  const customer = useParty("ar", customerId);
  useBreadcrumbTrail([
    ...c.nav("/sales/customers"),
    { label: customer.data?.name ?? "…", href: customerHref },
    { label: tcu("tabs.deliveries") },
  ]);
  return <DeliveryDetail id={deliveryId} />;
}

/** /sales/customers/[id]/invoices/[invoiceId] */
export function CustomerInvoiceDetail({
  customerId,
  invoiceId,
}: {
  customerId: string;
  invoiceId: string;
}) {
  const tcu = useTranslations("parties.customerPage");
  const c = useCrumbs();
  const customerHref = `/sales/customers/${encodeURIComponent(customerId)}`;
  const customer = useParty("ar", customerId);
  const invoice = useInvoice("ar", invoiceId);
  useBreadcrumbTrail([
    ...c.nav("/sales/customers"),
    { label: customer.data?.name ?? "…", href: customerHref },
    { label: tcu("tabs.invoices"), href: `${customerHref}?tab=invoices` },
    { label: invoice.data?.number ?? invoiceId },
  ]);
  return <InvoiceDetail kind="ar" id={invoiceId} />;
}

/** /sales/customers/[id]/payments/[paymentId] */
export function CustomerPaymentDetail({
  customerId,
  paymentId,
}: {
  customerId: string;
  paymentId: string;
}) {
  const tcu = useTranslations("parties.customerPage");
  const c = useCrumbs();
  const customerHref = `/sales/customers/${encodeURIComponent(customerId)}`;
  const customer = useParty("ar", customerId);
  useBreadcrumbTrail([
    ...c.nav("/sales/customers"),
    { label: customer.data?.name ?? "…", href: customerHref },
    { label: tcu("tabs.payments") },
  ]);
  return <PaymentDetail kind="ar" id={paymentId} />;
}
