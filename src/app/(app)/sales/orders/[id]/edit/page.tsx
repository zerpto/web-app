import { OrderForm } from "@/components/orders/order-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("editSalesOrder");

export default async function Page({ params }: PageProps<"/sales/orders/[id]/edit">) {
  const { id } = await params;
  return <OrderForm kind="sales_order" orderId={id} />;
}
