import { FulfilmentPage } from "@/components/orders/fulfilment";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("receipts");

export default function Page() {
  return <FulfilmentPage kind="receipt" />;
}
