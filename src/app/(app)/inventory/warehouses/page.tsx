import { WarehousesPage } from "@/components/inventory/warehouses-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("warehouses");

export default function Page() {
  return <WarehousesPage />;
}
