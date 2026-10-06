import { CategoryForm } from "@/components/assets/category-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("editAssetCategory");

export default async function Page({ params }: PageProps<"/catalog/asset-categories/[id]/edit">) {
  const { id } = await params;
  return <CategoryForm categoryId={id} />;
}
