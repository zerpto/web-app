import { AssetRegisterReport } from "@/components/reports/compliance-reports";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("assetRegister");

export default function Page() {
  return <AssetRegisterReport />;
}
