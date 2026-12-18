import { CashAccountList } from "@/components/dummy/cash-account-list";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default function Page() {
  return <CashAccountList />;
}
