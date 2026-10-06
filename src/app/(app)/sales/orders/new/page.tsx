import { OrderForm } from "@/components/orders/order-form";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("newSalesOrder");

export default async function Page({ searchParams }: PageProps<"/sales/orders/new">) {
  const query = await searchParams;
  return <OrderForm kind="sales_order" presetParty={firstParam(query.customer)} />;
}
