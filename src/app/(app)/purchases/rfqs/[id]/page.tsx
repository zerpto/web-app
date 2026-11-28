import { RfqDetail } from "@/components/rfq/rfq-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("rfq");

export default async function Page({ params }: PageProps<"/purchases/rfqs/[id]">) {
  const { id } = await params;
  return <RfqDetail id={id} />;
}
