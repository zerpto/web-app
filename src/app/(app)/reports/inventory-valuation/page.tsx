import { InventoryValuationReport } from "@/components/reports/inventory-reports";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("inventoryValuation");

export default async function Page({ searchParams }: PageProps<"/reports/inventory-valuation">) {
  const query = await searchParams;
  return <InventoryValuationReport initialWarehouse={firstParam(query.warehouse)} />;
}
