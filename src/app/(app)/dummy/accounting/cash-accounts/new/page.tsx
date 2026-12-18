import { NewCashAccountPage } from "@/components/dummy/cash-account-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default function Page() {
  return <NewCashAccountPage />;
}
