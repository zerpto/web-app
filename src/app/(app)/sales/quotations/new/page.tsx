import { QuotationForm } from "@/components/quotations/quotation-form";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("newQuotation");

export default async function Page({ searchParams }: PageProps<"/sales/quotations/new">) {
  const query = await searchParams;
  return <QuotationForm presetCustomer={firstParam(query.customer)} />;
}
