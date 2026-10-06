import { OrdersPage } from "@/components/orders/orders-page";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("purchaseOrders");

export default async function Page({ searchParams }: PageProps<"/purchases/orders">) {
  const query = await searchParams;
  return <OrdersPage kind="purchase_order" initialParty={firstParam(query.vendor)} />;
}
