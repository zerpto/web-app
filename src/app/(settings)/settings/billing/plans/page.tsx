import { PlansView } from "@/components/billing/plans-view";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("billingPlans");

export default function Page() {
  return <PlansView />;
}
