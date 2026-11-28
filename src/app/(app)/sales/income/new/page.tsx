import { IncomeForm } from "@/components/finance/income-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("newIncome");

export default function Page() {
  return <IncomeForm />;
}
