import { QuotationForm } from "@/components/quotations/quotation-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("editQuotation");

export default async function Page({ params }: PageProps<"/sales/quotations/[id]/edit">) {
  const { id } = await params;
  return <QuotationForm quotationId={id} />;
}
