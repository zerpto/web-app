import { OrderForm } from "@/components/orders/order-form";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("newPurchaseOrder");

export default async function Page({ searchParams }: PageProps<"/purchases/orders/new">) {
  const query = await searchParams;
  return <OrderForm kind="purchase_order" presetParty={firstParam(query.vendor)} />;
}
