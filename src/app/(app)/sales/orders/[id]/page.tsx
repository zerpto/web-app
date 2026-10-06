import { OrderDetail } from "@/components/orders/order-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("salesOrder");

export default async function Page({ params }: PageProps<"/sales/orders/[id]">) {
  const { id } = await params;
  return <OrderDetail kind="sales_order" id={id} />;
}
