import { InvoiceDetail } from "@/components/finance/invoice-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("bill");

export default async function Page({ params }: PageProps<"/purchases/bills/[id]">) {
  const { id } = await params;
  return <InvoiceDetail kind="ap" id={id} />;
}
