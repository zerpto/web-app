import { InvoiceForm } from "@/components/finance/invoice-form";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("newInvoice");

export default async function Page({ searchParams }: PageProps<"/sales/invoices/new">) {
  const query = await searchParams;
  return <InvoiceForm kind="ar" presetParty={firstParam(query.customer)} />;
}
