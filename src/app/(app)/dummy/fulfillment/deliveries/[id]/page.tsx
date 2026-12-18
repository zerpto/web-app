import { SalesDetailPage } from "@/components/dummy/sales/sales-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ params }: PageProps<"/dummy/fulfillment/deliveries/[id]">) {
  const { id } = await params;
  return <SalesDetailPage kind="delivery" id={decodeURIComponent(id)} />;
}
