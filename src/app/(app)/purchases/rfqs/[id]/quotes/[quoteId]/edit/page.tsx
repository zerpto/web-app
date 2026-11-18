import { RfqQuoteForm } from "@/components/rfq/rfq-quote-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("editRfqQuote");

export default async function Page({
  params,
}: PageProps<"/purchases/rfqs/[id]/quotes/[quoteId]/edit">) {
  const { id, quoteId } = await params;
  return <RfqQuoteForm rfqId={id} quoteId={quoteId} />;
}
