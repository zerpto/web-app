import { RfqComparison } from "@/components/rfq/rfq-comparison";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("rfqComparison");

export default async function Page({ params }: PageProps<"/purchases/rfqs/[id]/comparison">) {
  const { id } = await params;
  return <RfqComparison id={id} />;
}
