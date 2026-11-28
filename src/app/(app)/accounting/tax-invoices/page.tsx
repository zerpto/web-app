import { TaxInvoicesPage } from "@/components/tax/tax-invoices-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("taxInvoices");

export default function Page() {
  return <TaxInvoicesPage />;
}
