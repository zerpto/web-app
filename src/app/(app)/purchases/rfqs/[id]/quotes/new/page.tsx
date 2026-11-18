import { RfqQuoteForm } from "@/components/rfq/rfq-quote-form";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("newRfqQuote");

export default async function Page({
  params,
  searchParams,
}: PageProps<"/purchases/rfqs/[id]/quotes/new">) {
  const { id } = await params;
  const query = await searchParams;
  return <RfqQuoteForm rfqId={id} presetVendor={firstParam(query.vendor)} />;
}
