import { NewBillFromReceiptPage } from "@/components/dummy/bill-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({
  params,
}: PageProps<"/dummy/fulfillment/receipts/[id]/bills/new">) {
  const { id } = await params;
  return <NewBillFromReceiptPage id={decodeURIComponent(id)} />;
}
