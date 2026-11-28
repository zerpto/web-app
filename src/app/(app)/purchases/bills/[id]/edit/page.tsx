import { InvoiceForm } from "@/components/finance/invoice-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("editBill");

export default async function Page({ params }: PageProps<"/purchases/bills/[id]/edit">) {
  const { id } = await params;
  return <InvoiceForm kind="ap" invoiceId={id} />;
}
