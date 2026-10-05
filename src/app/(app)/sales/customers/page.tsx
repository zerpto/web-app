import { PartiesPage } from "@/components/finance/parties-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("customers");

export default function Page() {
  return <PartiesPage kind="ar" />;
}
