import { FulfilmentForm } from "@/components/orders/fulfilment-form";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("newReceipt");

export default async function Page({ searchParams }: PageProps<"/purchases/receipts/new">) {
  const query = await searchParams;
  return <FulfilmentForm kind="receipt" presetOrder={firstParam(query.order)} />;
}
