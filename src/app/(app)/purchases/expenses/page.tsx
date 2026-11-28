import { ExpensesPage } from "@/components/finance/expenses-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("expenses");

export default function Page() {
  return <ExpensesPage />;
}
