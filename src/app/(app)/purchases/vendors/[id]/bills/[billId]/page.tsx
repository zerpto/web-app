import { VendorBillDetail } from "@/components/finance/vendor-documents";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("bill");

export default async function Page({
  params,
}: PageProps<"/purchases/vendors/[id]/bills/[billId]">) {
  const { id, billId } = await params;
  return <VendorBillDetail vendorId={id} billId={billId} />;
}
