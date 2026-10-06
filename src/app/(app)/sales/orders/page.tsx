import { OrdersPage } from "@/components/orders/orders-page";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("salesOrders");

export default async function Page({ searchParams }: PageProps<"/sales/orders">) {
  const query = await searchParams;
  return <OrdersPage kind="sales_order" initialParty={firstParam(query.customer)} />;
}
