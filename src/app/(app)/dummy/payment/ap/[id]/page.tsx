import { PaymentPage } from "@/components/dummy/payment-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ params }: PageProps<"/dummy/payment/ap/[id]">) {
  const { id: payment } = await params;
  return <PaymentPage id={decodeURIComponent(payment)} />;
}
