import { PpnReport } from "@/components/reports/compliance-reports";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("ppn");

export default function Page() {
  return <PpnReport />;
}
