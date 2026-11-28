import { OrdersPage } from "@/components/orders/orders-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("purchaseOrders");

export default function Page() {
  return <OrdersPage kind="purchase_order" />;
}
