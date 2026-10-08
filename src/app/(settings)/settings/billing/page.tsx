import { BillingOverview } from "@/components/billing/billing-overview";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("billing");

export default function Page() {
  return <BillingOverview />;
}
