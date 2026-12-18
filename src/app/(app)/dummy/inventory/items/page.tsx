import { ItemList } from "@/components/dummy/item-list";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default function Page() {
  return <ItemList />;
}
