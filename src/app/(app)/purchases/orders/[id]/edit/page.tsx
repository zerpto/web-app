import { OrderForm } from "@/components/orders/order-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("editPurchaseOrder");

export default async function Page({ params }: PageProps<"/purchases/orders/[id]/edit">) {
  const { id } = await params;
  return <OrderForm kind="purchase_order" orderId={id} />;
}
