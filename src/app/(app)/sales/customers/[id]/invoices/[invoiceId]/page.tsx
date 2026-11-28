import { CustomerInvoiceDetail } from "@/components/finance/customer-documents";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("invoice");

export default async function Page({
  params,
}: PageProps<"/sales/customers/[id]/invoices/[invoiceId]">) {
  const { id, invoiceId } = await params;
  return <CustomerInvoiceDetail customerId={id} invoiceId={invoiceId} />;
}
