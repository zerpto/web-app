import { CustomerDeliveryDetail } from "@/components/finance/customer-documents";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("deliveries");

export default async function Page({
  params,
}: PageProps<"/sales/customers/[id]/deliveries/[deliveryId]">) {
  const { id, deliveryId } = await params;
  return <CustomerDeliveryDetail customerId={id} deliveryId={deliveryId} />;
}
