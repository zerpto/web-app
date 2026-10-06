import { ItemForm } from "@/components/finance/item-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("newItem");

export default function Page() {
  return <ItemForm  />;
}
