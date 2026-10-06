import { WarehouseForm } from "@/components/inventory/warehouse-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("newWarehouse");

export default function Page() {
  return <WarehouseForm  />;
}
