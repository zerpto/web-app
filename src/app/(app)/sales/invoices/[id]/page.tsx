import { InvoiceDetail } from "@/components/finance/invoice-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("invoice");

export default async function Page({ params }: PageProps<"/sales/invoices/[id]">) {
  const { id } = await params;
  return <InvoiceDetail kind="ar" id={id} />;
}
