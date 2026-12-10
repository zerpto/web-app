import { PurchaseOrderPage } from "@/components/dummy/purchase-order-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ params }: PageProps<"/dummy/po/[po]">) {
  const { po } = await params;
  return <PurchaseOrderPage id={decodeURIComponent(po)} />;
}
