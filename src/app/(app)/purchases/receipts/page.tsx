import { FulfilmentPage } from "@/components/orders/fulfilment";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("receipts");

export default async function Page({ searchParams }: PageProps<"/purchases/receipts">) {
  const query = await searchParams;
  return <FulfilmentPage kind="receipt" initialOrder={firstParam(query.order)} />;
}
