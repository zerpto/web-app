import { IncomeDetail } from "@/components/finance/income-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("incomeEntry");

export default async function Page({ params }: PageProps<"/sales/income/[id]">) {
  const { id } = await params;
  return <IncomeDetail id={id} />;
}
