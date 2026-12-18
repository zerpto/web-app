import { BillPage } from "@/components/dummy/bill-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ params }: PageProps<"/dummy/invoicing/bills/[id]">) {
  const { id: bill } = await params;
  return <BillPage id={decodeURIComponent(bill)} />;
}
