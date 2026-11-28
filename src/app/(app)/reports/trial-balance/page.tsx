import { TrialBalanceReport } from "@/components/reports/statements";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("trialBalance");

export default function Page() {
  return <TrialBalanceReport />;
}
