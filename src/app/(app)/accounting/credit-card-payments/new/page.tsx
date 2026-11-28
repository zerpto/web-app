import { CreditCardPaymentForm } from "@/components/bank/credit-card-payment-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("newCreditCardPayment");

export default function Page() {
  return <CreditCardPaymentForm />;
}
