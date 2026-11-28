import { MovementsPage } from "@/components/inventory/movements-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("movements");

export default function Page() {
  return <MovementsPage />;
}
