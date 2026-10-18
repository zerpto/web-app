import { PartyDetail } from "@/components/finance/party-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("vendor");

export default async function Page({ params }: PageProps<"/purchases/vendors/[id]">) {
  const { id } = await params;
  return <PartyDetail kind="ap" partyId={id} />;
}
