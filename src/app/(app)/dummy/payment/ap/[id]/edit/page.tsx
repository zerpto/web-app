import { EditPaymentPage } from "@/components/dummy/payment-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ params }: PageProps<"/dummy/payment/ap/[id]/edit">) {
  const { id: payment } = await params;
  return <EditPaymentPage id={decodeURIComponent(payment)} />;
}
