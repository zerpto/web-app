import { CategoryForm } from "@/components/assets/category-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("newAssetCategory");

export default function Page() {
  return <CategoryForm />;
}
