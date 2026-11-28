import { RfqForm } from "@/components/rfq/rfq-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("editRfq");

export default async function Page({ params }: PageProps<"/purchases/rfqs/[id]/edit">) {
  const { id } = await params;
  return <RfqForm rfqId={id} />;
}
