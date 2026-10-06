import { BankAccountsPage } from "@/components/bank/bank-accounts-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("bankAccounts");

export default function Page() {
  return <BankAccountsPage />;
}
