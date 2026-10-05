import { AgingReport } from "@/components/reports/aging-report";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("apAging");

export default function Page() {
  return <AgingReport kind="ap" />;
}
