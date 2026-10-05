import { TaxRatesPage } from "@/components/finance/tax-rates-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("taxRates");

export default function Page() {
  return <TaxRatesPage />;
}
