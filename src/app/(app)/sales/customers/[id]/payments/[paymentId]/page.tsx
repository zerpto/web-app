import { CustomerPaymentDetail } from "@/components/finance/customer-documents";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("payment");

export default async function Page({
  params,
}: PageProps<"/sales/customers/[id]/payments/[paymentId]">) {
  const { id, paymentId } = await params;
  return <CustomerPaymentDetail customerId={id} paymentId={paymentId} />;
}
