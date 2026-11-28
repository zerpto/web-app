import { RfqsPage } from "@/components/rfq/rfqs-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("rfqs");

export default function Page() {
  return <RfqsPage />;
}
