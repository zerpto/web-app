import { WithholdingReport } from "@/components/reports/compliance-reports";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("pphWithholding");

export default function Page() {
  return <WithholdingReport />;
}
