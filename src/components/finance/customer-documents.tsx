"use client";

import { DeliveryDetail } from "@/components/orders/delivery-detail";
import { OrderDetail } from "@/components/orders/order-detail";
import { InvoiceDetail } from "./invoice-detail";
import { PaymentDetail } from "./payment-detail";

/** /sales/customers/[id]/orders/[orderId]: the regular sales order page, reached from a customer. */
export function CustomerOrderDetail({ orderId }: { customerId: string; orderId: string }) {
  return <OrderDetail kind="sales_order" id={orderId} />;
}

/** /sales/customers/[id]/deliveries/[deliveryId] */
export function CustomerDeliveryDetail({ deliveryId }: { customerId: string; deliveryId: string }) {
  return <DeliveryDetail id={deliveryId} />;
}

/** /sales/customers/[id]/invoices/[invoiceId] */
export function CustomerInvoiceDetail({ invoiceId }: { customerId: string; invoiceId: string }) {
  return <InvoiceDetail kind="ar" id={invoiceId} />;
}

/** /sales/customers/[id]/payments/[paymentId] */
export function CustomerPaymentDetail({ paymentId }: { customerId: string; paymentId: string }) {
  return <PaymentDetail kind="ar" id={paymentId} />;
}
