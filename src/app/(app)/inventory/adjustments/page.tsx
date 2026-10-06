import { AdjustmentsPage } from "@/components/inventory/stock-docs";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("adjustments");

export default function Page() {
  return <AdjustmentsPage />;
}
