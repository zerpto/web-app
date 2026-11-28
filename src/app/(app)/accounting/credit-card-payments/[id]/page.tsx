import { CreditCardPaymentDetail } from "@/components/bank/credit-card-payment-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("creditCardPayment");

export default async function Page({ params }: PageProps<"/accounting/credit-card-payments/[id]">) {
  const { id } = await params;
  return <CreditCardPaymentDetail id={id} />;
}
