import { EditPurchaseOrderPage } from "@/components/dummy/purchase-order-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ params }: PageProps<"/dummy/order/purchasing/[id]/edit">) {
  const { id: po } = await params;
  return <EditPurchaseOrderPage id={decodeURIComponent(po)} />;
}
