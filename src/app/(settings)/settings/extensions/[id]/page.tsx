import { ExtensionDetail } from "@/components/settings/extension-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("extension");

export default async function Page({ params }: PageProps<"/settings/extensions/[id]">) {
  const { id } = await params;
  return <ExtensionDetail id={id} />;
}
