import { TaxSettings } from "@/components/tax/tax-settings";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("taxSettings");

export default function Page() {
  return <TaxSettings />;
}
