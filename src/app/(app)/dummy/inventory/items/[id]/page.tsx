import { Suspense } from "react";
import { ItemPage } from "@/components/dummy/item-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ params }: PageProps<"/dummy/inventory/items/[id]">) {
  const { id: item } = await params;
  // The page reads `?tab=`.
  return (
    <Suspense>
      <ItemPage sku={decodeURIComponent(item)} />
    </Suspense>
  );
}
