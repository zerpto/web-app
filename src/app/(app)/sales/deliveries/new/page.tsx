import { FulfilmentForm } from "@/components/orders/fulfilment-form";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("newDelivery");

export default async function Page({ searchParams }: PageProps<"/sales/deliveries/new">) {
  const query = await searchParams;
  return <FulfilmentForm kind="delivery" presetOrder={firstParam(query.order)} />;
}
