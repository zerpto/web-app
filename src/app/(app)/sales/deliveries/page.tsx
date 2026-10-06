import { FulfilmentPage } from "@/components/orders/fulfilment";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("deliveries");

export default async function Page({ searchParams }: PageProps<"/sales/deliveries">) {
  const query = await searchParams;
  return <FulfilmentPage kind="delivery" initialOrder={firstParam(query.order)} />;
}
