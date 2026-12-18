import { PaymentList } from "@/components/dummy/payment-list";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default function Page() {
  return <PaymentList />;
}
