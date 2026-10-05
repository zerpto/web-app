import { AgingReport } from "@/components/reports/aging-report";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("arAging");

export default function Page() {
  return <AgingReport kind="ar" />;
}
