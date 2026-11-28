import { InvoicesPage } from "@/components/finance/invoices-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("bills");

export default function Page() {
  return <InvoicesPage kind="ap" />;
}
