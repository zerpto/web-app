import { ItemForm } from "@/components/finance/item-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("editItem");

export default async function Page({ params }: PageProps<"/catalog/items/[id]/edit">) {
  const { id } = await params;
  return <ItemForm  itemId={id} />;
}
