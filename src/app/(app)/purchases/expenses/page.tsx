import { ExpensesPage } from "@/components/finance/expenses-page";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("expenses");

export default async function Page({ searchParams }: PageProps<"/purchases/expenses">) {
  const query = await searchParams;
  return <ExpensesPage initialVendor={firstParam(query.vendor)} />;
}
