import { VendorReceiptDetail } from "@/components/orders/vendor-receipt-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("receipt");

export default async function Page({
  params,
}: PageProps<"/purchases/vendors/[id]/receipts/[receiptId]">) {
  const { id, receiptId } = await params;
  return <VendorReceiptDetail vendorId={id} receiptId={receiptId} />;
}
