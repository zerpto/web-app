import { ReceiptForm } from "@/components/orders/receipt-form";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("newReceipt");

export default async function Page({ searchParams }: PageProps<"/purchases/receipts/new">) {
  const query = await searchParams;
  return <ReceiptForm presetOrder={firstParam(query.order)} />;
}
