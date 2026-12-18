import { EditSalesPage } from "@/components/dummy/sales/sales-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({
  params,
}: PageProps<"/dummy/fulfillment/deliveries/[id]/edit">) {
  const { id } = await params;
  return <EditSalesPage kind="delivery" id={decodeURIComponent(id)} />;
}
