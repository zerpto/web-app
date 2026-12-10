import { GoodsReceiptPage } from "@/components/dummy/goods-receipt-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ params, searchParams }: PageProps<"/dummy/gr/[gr]">) {
  const { gr } = await params;
  const { po } = await searchParams;
  return (
    <GoodsReceiptPage
      id={decodeURIComponent(gr)}
      fromPo={typeof po === "string" ? po : undefined}
    />
  );
}
