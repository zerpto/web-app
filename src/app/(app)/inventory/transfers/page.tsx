import { TransfersPage } from "@/components/inventory/stock-docs";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("transfers");

export default function Page() {
  return <TransfersPage />;
}
