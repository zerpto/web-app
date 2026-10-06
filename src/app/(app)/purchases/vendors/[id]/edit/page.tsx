import { PartyForm } from "@/components/finance/party-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("editVendor");

export default async function Page({ params }: PageProps<"/purchases/vendors/[id]/edit">) {
  const { id } = await params;
  return <PartyForm kind="ap" partyId={id} />;
}
