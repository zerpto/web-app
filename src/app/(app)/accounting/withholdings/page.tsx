import { WithholdingsPage } from "@/components/tax/withholdings-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("withholdings");

export default function Page() {
  return <WithholdingsPage />;
}
