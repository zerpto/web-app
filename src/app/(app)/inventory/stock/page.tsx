import { StockPage } from "@/components/inventory/stock-page";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("stock");

export default async function Page({ searchParams }: PageProps<"/inventory/stock">) {
  const query = await searchParams;
  return (
    <StockPage
      initialItem={firstParam(query.item)}
      initialWarehouse={firstParam(query.warehouse)}
    />
  );
}
