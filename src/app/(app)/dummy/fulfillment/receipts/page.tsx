import { GoodsReceiptList } from "@/components/dummy/goods-receipt-list";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

/** `?order=PO-…` shows only the receipts of that purchase order. */
export default async function Page({ searchParams }: PageProps<"/dummy/fulfillment/receipts">) {
  const { order } = await searchParams;
  return <GoodsReceiptList order={typeof order === "string" && order ? order : undefined} />;
}
