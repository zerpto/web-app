import { IncomePage } from "@/components/finance/income-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("income");

export default function Page() {
  return <IncomePage />;
}
