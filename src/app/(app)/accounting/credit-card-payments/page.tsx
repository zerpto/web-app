import { CreditCardPaymentPage } from "@/components/bank/credit-card-payment-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("creditCardPayments");

export default function Page() {
  return <CreditCardPaymentPage />;
}
