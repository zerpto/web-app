import { ReceiptEditPage } from "@/components/orders/vendor-receipt-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("receipt");

export default async function Page({ params }: PageProps<"/purchases/receipts/[id]/edit">) {
  const { id } = await params;
  return <ReceiptEditPage receiptId={id} />;
}
