import { PaymentDetail } from "@/components/finance/payment-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("payment");

export default async function Page({ params }: PageProps<"/sales/payments/[id]">) {
  const { id } = await params;
  return <PaymentDetail kind="ar" id={id} />;
}
