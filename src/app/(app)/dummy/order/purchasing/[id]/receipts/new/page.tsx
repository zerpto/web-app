import { NewGoodsReceiptFromOrderPage } from "@/components/dummy/goods-receipt-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({
  params,
}: PageProps<"/dummy/order/purchasing/[id]/receipts/new">) {
  const { id } = await params;
  return <NewGoodsReceiptFromOrderPage id={decodeURIComponent(id)} />;
}
