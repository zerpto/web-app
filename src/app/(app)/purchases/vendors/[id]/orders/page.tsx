import { VendorOrderPage } from "@/components/orders/vendor-order-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("newPurchaseOrder");

export default async function Page({ params }: PageProps<"/purchases/vendors/[id]/orders">) {
  const { id } = await params;
  return <VendorOrderPage vendorId={id} />;
}
