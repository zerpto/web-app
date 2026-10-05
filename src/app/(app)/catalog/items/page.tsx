import { ItemsPage } from "@/components/finance/items-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("items");

export default function Page() {
  return <ItemsPage />;
}
