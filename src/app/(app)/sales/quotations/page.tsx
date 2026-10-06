import { OrdersPage } from "@/components/orders/orders-page";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("quotations");

export default async function Page({ searchParams }: PageProps<"/sales/quotations">) {
  const query = await searchParams;
  return <OrdersPage kind="quotation" initialParty={firstParam(query.customer)} />;
}
