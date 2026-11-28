import { StockCardReport } from "@/components/reports/inventory-reports";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("stockCard");

export default async function Page({ searchParams }: PageProps<"/reports/stock-card">) {
  const query = await searchParams;
  return (
    <StockCardReport
      initialItem={firstParam(query.item)}
      initialWarehouse={firstParam(query.warehouse)}
    />
  );
}
