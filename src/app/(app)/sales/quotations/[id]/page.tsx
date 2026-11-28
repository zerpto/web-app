import { QuotationDetail } from "@/components/quotations/quotation-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("quotation");

export default async function Page({ params }: PageProps<"/sales/quotations/[id]">) {
  const { id } = await params;
  return <QuotationDetail id={id} />;
}
