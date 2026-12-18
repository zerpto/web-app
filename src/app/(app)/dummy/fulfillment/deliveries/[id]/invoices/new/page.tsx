import { NewSalesFromSourcePage } from "@/components/dummy/sales/sales-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({
  params,
}: PageProps<"/dummy/fulfillment/deliveries/[id]/invoices/new">) {
  const { id } = await params;
  return <NewSalesFromSourcePage kind="invoice" id={decodeURIComponent(id)} />;
}
