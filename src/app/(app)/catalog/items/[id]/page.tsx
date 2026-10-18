import { ItemDetail } from "@/components/finance/item-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("item");

export default async function Page({ params }: PageProps<"/catalog/items/[id]">) {
  const { id } = await params;
  return <ItemDetail itemId={id} />;
}
