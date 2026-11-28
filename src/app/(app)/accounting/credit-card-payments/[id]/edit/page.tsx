import { CreditCardPaymentForm } from "@/components/bank/credit-card-payment-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("editCreditCardPayment");

export default async function Page({
  params,
}: PageProps<"/accounting/credit-card-payments/[id]/edit">) {
  const { id } = await params;
  return <CreditCardPaymentForm paymentId={id} />;
}
