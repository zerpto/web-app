import { PaymentsPage } from "@/components/finance/payments-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("salesPayments");

export default function Page() {
  return <PaymentsPage kind="ar" />;
}
