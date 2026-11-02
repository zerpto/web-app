import { StockPage } from "@/components/inventory/stock-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("stock");

export default function Page() {
  return <StockPage />;
}
