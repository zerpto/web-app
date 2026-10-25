import { VendorPaymentDetail } from "@/components/finance/vendor-documents";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("payment");

export default async function Page({
  params,
}: PageProps<"/purchases/vendors/[id]/payments/[paymentId]">) {
  const { id, paymentId } = await params;
  return <VendorPaymentDetail vendorId={id} paymentId={paymentId} />;
}
