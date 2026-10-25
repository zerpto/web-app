import { ExpenseDetail } from "@/components/finance/expense-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("expense");

export default async function Page({ params }: PageProps<"/purchases/expenses/[id]">) {
  const { id } = await params;
  return <ExpenseDetail id={id} />;
}
