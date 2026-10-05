import { ReportsIndex } from "@/components/reports/reports-index";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("reports");

export default function Page() {
  return <ReportsIndex />;
}
