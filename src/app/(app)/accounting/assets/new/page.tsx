import { AssetForm } from "@/components/assets/asset-form";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("newAsset");

export default async function Page({ searchParams }: PageProps<"/accounting/assets/new">) {
  const query = await searchParams;
  return <AssetForm initialBill={firstParam(query.bill)} initialLine={firstParam(query.line)} />;
}
