import { PeriodsPage } from "@/components/finance/periods-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("periods");

export default function Page() {
  return <PeriodsPage />;
}
