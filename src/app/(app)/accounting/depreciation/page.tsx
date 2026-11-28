import { DepreciationPage } from "@/components/assets/depreciation-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("depreciation");

export default function Page() {
  return <DepreciationPage />;
}
