import { CreditCardsPage } from "@/components/bank/credit-cards-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("creditCards");

export default function Page() {
  return <CreditCardsPage />;
}
