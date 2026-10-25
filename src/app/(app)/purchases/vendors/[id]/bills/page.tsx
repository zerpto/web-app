import { VendorBillNew } from "@/components/finance/vendor-documents";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("newBill");

export default async function Page({ params }: PageProps<"/purchases/vendors/[id]/bills">) {
  const { id } = await params;
  return <VendorBillNew vendorId={id} />;
}
