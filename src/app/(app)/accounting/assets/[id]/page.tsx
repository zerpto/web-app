import { AssetDetail } from "@/components/assets/asset-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("asset");

export default async function Page({ params }: PageProps<"/accounting/assets/[id]">) {
  const { id } = await params;
  return <AssetDetail id={id} />;
}
