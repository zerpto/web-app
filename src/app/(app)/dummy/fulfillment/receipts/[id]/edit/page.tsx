import { EditGoodsReceiptPage } from "@/components/dummy/goods-receipt-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ params }: PageProps<"/dummy/fulfillment/receipts/[id]/edit">) {
  const { id: gr } = await params;
  return <EditGoodsReceiptPage id={decodeURIComponent(gr)} />;
}
