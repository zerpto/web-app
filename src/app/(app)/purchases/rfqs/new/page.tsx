import { RfqForm } from "@/components/rfq/rfq-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("newRfq");

export default function Page() {
  return <RfqForm />;
}
