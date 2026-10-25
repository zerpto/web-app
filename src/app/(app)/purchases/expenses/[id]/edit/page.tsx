import { ExpenseForm } from "@/components/finance/expense-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("editExpense");

export default async function Page({ params }: PageProps<"/purchases/expenses/[id]/edit">) {
  const { id } = await params;
  return <ExpenseForm expenseId={id} />;
}
