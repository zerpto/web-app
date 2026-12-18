import { EditItemPage } from "@/components/dummy/item-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ params }: PageProps<"/dummy/inventory/items/[id]/edit">) {
  const { id: item } = await params;
  return <EditItemPage sku={decodeURIComponent(item)} />;
}
