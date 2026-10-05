import { InvoiceForm } from "@/components/finance/invoice-form";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("newBill");

export default async function Page({ searchParams }: PageProps<"/purchases/bills/new">) {
  const query = await searchParams;
  return <InvoiceForm kind="ap" presetParty={firstParam(query.vendor)} />;
}
