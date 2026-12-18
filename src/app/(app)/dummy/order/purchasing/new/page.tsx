import { NewPurchaseOrderPage } from "@/components/dummy/purchase-order-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ searchParams }: PageProps<"/dummy/order/purchasing/new">) {
  const { source } = await searchParams;
  return <NewPurchaseOrderPage source={typeof source === "string" ? source : undefined} />;
}
