import { ProfitAndLossReport } from "@/components/reports/statements";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("profitAndLoss");

export default function Page() {
  return <ProfitAndLossReport />;
}
