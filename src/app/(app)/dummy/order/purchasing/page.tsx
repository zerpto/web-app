import { PurchaseOrderList } from "@/components/dummy/purchase-order-list";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default function Page() {
  return <PurchaseOrderList />;
}
