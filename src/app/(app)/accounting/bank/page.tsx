import { CashAccountsPage } from "@/components/bank/cash-accounts-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("bankAccounts");

export default function Page() {
  return <CashAccountsPage />;
}
