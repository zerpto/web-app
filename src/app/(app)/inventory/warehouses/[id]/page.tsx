import { WarehouseDetail } from "@/components/inventory/warehouse-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("warehouse");

export default async function Page({ params }: PageProps<"/inventory/warehouses/[id]">) {
  const { id } = await params;
  return <WarehouseDetail warehouseId={id} />;
}
