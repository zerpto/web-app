"use client";

import { useTranslations } from "next-intl";
import { DeliveryDetail } from "@/components/orders/delivery-detail";
import { OrderDetail } from "@/components/orders/order-detail";
import { DOCS } from "@/lib/finance";
import { InvoiceDetail } from "./invoice-detail";
import { useParty } from "./lookups";
import { PaymentDetail } from "./payment-detail";

const TAB = {
  order: "orders",
  delivery: "deliveries",
  invoice: "invoices",
  payment: "payments",
} as const;

/** Where "back" goes from a customer's document: the matching tab of the customer's page. */
export function useCustomerBack(customerId: string, document: keyof typeof TAB) {
  const tu = useTranslations("parties.vendorPage");
  const query = useParty("ar", customerId);
  return {
    backHref: `${DOCS.ar.partiesHref}/${encodeURIComponent(customerId)}?tab=${TAB[document]}`,
    backLabel: tu("backToVendor", { name: query.data?.name ?? "…" }),
  };
}

/** /sales/customers/[id]/orders/[orderId]: the regular sales order page, reached from a customer. */
export function CustomerOrderDetail({
  customerId,
  orderId,
}: {
  customerId: string;
  orderId: string;
}) {
  const back = useCustomerBack(customerId, "order");
  return <OrderDetail kind="sales_order" id={orderId} {...back} />;
}

/** /sales/customers/[id]/deliveries/[deliveryId] */
export function CustomerDeliveryDetail({
  customerId,
  deliveryId,
}: {
  customerId: string;
  deliveryId: string;
}) {
  const back = useCustomerBack(customerId, "delivery");
  return <DeliveryDetail id={deliveryId} {...back} />;
}

/** /sales/customers/[id]/invoices/[invoiceId] */
export function CustomerInvoiceDetail({
  customerId,
  invoiceId,
}: {
  customerId: string;
  invoiceId: string;
}) {
  const back = useCustomerBack(customerId, "invoice");
  return <InvoiceDetail kind="ar" id={invoiceId} {...back} />;
}

/** /sales/customers/[id]/payments/[paymentId] */
export function CustomerPaymentDetail({
  customerId,
  paymentId,
}: {
  customerId: string;
  paymentId: string;
}) {
  const back = useCustomerBack(customerId, "payment");
  return <PaymentDetail kind="ar" id={paymentId} {...back} />;
}
