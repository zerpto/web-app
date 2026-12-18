import { NewGoodsReceiptPage } from "@/components/dummy/goods-receipt-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ searchParams }: PageProps<"/dummy/fulfillment/receipts/new">) {
  const { source } = await searchParams;
  return <NewGoodsReceiptPage source={typeof source === "string" ? source : undefined} />;
}
