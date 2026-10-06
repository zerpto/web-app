import { OrderDetail } from "@/components/orders/order-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("purchaseOrder");

export default async function Page({ params }: PageProps<"/purchases/orders/[id]">) {
  const { id } = await params;
  return <OrderDetail kind="purchase_order" id={id} />;
}
