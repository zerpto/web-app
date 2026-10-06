import { AssetsPage } from "@/components/assets/assets-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("assets");

export default function Page() {
  return <AssetsPage />;
}
