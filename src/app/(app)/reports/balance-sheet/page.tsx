import { BalanceSheetReport } from "@/components/reports/statements";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("balanceSheet");

export default function Page() {
  return <BalanceSheetReport />;
}
