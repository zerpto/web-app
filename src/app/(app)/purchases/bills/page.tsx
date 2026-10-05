import { InvoicesPage } from "@/components/finance/invoices-page";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("bills");

export default async function Page({ searchParams }: PageProps<"/purchases/bills">) {
  const query = await searchParams;
  return <InvoicesPage kind="ap" initialParty={firstParam(query.vendor)} />;
}
