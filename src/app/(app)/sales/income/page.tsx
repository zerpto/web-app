import { IncomePage } from "@/components/finance/income-page";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("income");

export default async function Page({ searchParams }: PageProps<"/sales/income">) {
  const query = await searchParams;
  return <IncomePage initialCustomer={firstParam(query.customer)} />;
}
