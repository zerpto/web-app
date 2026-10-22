import { VendorOrderDetail } from "@/components/orders/vendor-order-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("purchaseOrder");

export default async function Page({
  params,
}: PageProps<"/purchases/vendors/[id]/orders/[orderId]">) {
  const { id, orderId } = await params;
  return <VendorOrderDetail vendorId={id} orderId={orderId} />;
}
