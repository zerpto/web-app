import { WarehouseForm } from "@/components/inventory/warehouse-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("editWarehouse");

export default async function Page({ params }: PageProps<"/inventory/warehouses/[id]/edit">) {
  const { id } = await params;
  return <WarehouseForm  warehouseId={id} />;
}
