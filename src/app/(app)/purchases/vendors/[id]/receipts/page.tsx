import { VendorReceiptPage } from "@/components/orders/vendor-receipt-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("newReceipt");

export default async function Page({ params }: PageProps<"/purchases/vendors/[id]/receipts">) {
  const { id } = await params;
  return <VendorReceiptPage vendorId={id} />;
}
