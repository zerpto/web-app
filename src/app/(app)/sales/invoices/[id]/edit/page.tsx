import { InvoiceForm } from "@/components/finance/invoice-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("editInvoice");

export default async function Page({ params }: PageProps<"/sales/invoices/[id]/edit">) {
  const { id } = await params;
  return <InvoiceForm kind="ar" invoiceId={id} />;
}
