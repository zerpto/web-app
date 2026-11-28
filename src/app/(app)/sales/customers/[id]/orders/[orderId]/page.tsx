import { CustomerOrderDetail } from "@/components/finance/customer-documents";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("salesOrder");

export default async function Page({
  params,
}: PageProps<"/sales/customers/[id]/orders/[orderId]">) {
  const { id, orderId } = await params;
  return <CustomerOrderDetail customerId={id} orderId={orderId} />;
}
