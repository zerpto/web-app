import { VendorPaymentNew } from "@/components/finance/vendor-documents";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("newPayment");

export default async function Page({
  params,
  searchParams,
}: PageProps<"/purchases/vendors/[id]/payments">) {
  const { id } = await params;
  const query = await searchParams;
  return <VendorPaymentNew vendorId={id} invoiceId={firstParam(query.invoice)} />;
}
