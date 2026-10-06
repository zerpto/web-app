import { AssetCategoriesPage } from "@/components/assets/categories-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("assetCategories");

export default function Page() {
  return <AssetCategoriesPage />;
}
