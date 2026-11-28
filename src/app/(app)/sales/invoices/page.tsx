import { InvoicesPage } from "@/components/finance/invoices-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("salesInvoices");

export default function Page() {
  return <InvoicesPage kind="ar" />;
}
