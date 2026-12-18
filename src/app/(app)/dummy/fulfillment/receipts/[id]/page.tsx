import { GoodsReceiptPage } from "@/components/dummy/goods-receipt-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({
  params,
  searchParams,
}: PageProps<"/dummy/fulfillment/receipts/[id]">) {
  const { id: gr } = await params;
  const { order } = await searchParams;
  return (
    <GoodsReceiptPage
      id={decodeURIComponent(gr)}
      fromPo={typeof order === "string" ? order : undefined}
    />
  );
}
