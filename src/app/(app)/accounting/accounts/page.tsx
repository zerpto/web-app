import { AccountsPage } from "@/components/finance/accounts-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("accounts");

export default function Page() {
  return <AccountsPage />;
}
