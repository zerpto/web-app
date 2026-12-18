import { SalesList } from "@/components/dummy/sales/sales-list";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default function Page() {
  return <SalesList kind="delivery" />;
}
