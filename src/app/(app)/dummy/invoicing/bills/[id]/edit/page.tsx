import { EditBillPage } from "@/components/dummy/bill-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ params }: PageProps<"/dummy/invoicing/bills/[id]/edit">) {
  const { id: bill } = await params;
  return <EditBillPage id={decodeURIComponent(bill)} />;
}
