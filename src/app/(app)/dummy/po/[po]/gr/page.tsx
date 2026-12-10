import { redirect } from "next/navigation";
import { BY_ID, docHref, receiptsOf } from "@/components/dummy/dummy-data";
import { GoodsReceiptListPage } from "@/components/dummy/goods-receipt-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

/** A PO's goods receipts. With exactly one, there is nothing to choose: go to it. */
export default async function Page({ params }: PageProps<"/dummy/po/[po]/gr">) {
  const id = decodeURIComponent((await params).po);
  const po = BY_ID.get(id);
  const receipts = po?.stage === "purchaseOrder" ? receiptsOf(po) : [];
  if (receipts.length === 1) {
    redirect(`${docHref(receipts[0]) ?? ""}?po=${encodeURIComponent(id)}`);
  }
  return <GoodsReceiptListPage po={id} />;
}
