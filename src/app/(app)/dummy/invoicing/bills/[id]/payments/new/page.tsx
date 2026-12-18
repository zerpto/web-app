import { NewPaymentFromBillPage } from "@/components/dummy/payment-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({
  params,
}: PageProps<"/dummy/invoicing/bills/[id]/payments/new">) {
  const { id } = await params;
  return <NewPaymentFromBillPage id={decodeURIComponent(id)} />;
}
