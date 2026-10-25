import { ExpenseForm } from "@/components/finance/expense-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("newExpense");

export default function Page() {
  return <ExpenseForm />;
}
