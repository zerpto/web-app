import { PaymentDetail } from "@/components/finance/payment-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("payment");

export default async function Page({ params }: PageProps<"/purchases/payments/[id]">) {
  const { id } = await params;
  return <PaymentDetail kind="ap" id={id} />;
}
