import { IncomeForm } from "@/components/finance/income-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("editIncome");

export default async function Page({ params }: PageProps<"/sales/income/[id]/edit">) {
  const { id } = await params;
  return <IncomeForm incomeId={id} />;
}
