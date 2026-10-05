import { InvoicesPage } from "@/components/finance/invoices-page";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("salesInvoices");

export default async function Page({ searchParams }: PageProps<"/sales/invoices">) {
  const query = await searchParams;
  return <InvoicesPage kind="ar" initialParty={firstParam(query.customer)} />;
}
