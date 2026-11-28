import { VendorOrderEdit } from "@/components/orders/vendor-order-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("editPurchaseOrder");

export default async function Page({
  params,
}: PageProps<"/purchases/vendors/[id]/orders/[orderId]/edit">) {
  const { id, orderId } = await params;
  return <VendorOrderEdit vendorId={id} orderId={orderId} />;
}
