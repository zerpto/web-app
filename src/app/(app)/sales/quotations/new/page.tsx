import { OrderForm } from "@/components/orders/order-form";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("newQuotation");

export default async function Page({ searchParams }: PageProps<"/sales/quotations/new">) {
  const query = await searchParams;
  return <OrderForm kind="quotation" presetParty={firstParam(query.customer)} />;
}
