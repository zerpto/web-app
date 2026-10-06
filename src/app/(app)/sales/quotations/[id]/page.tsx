import { OrderDetail } from "@/components/orders/order-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("quotation");

export default async function Page({ params }: PageProps<"/sales/quotations/[id]">) {
  const { id } = await params;
  return <OrderDetail kind="quotation" id={id} />;
}
