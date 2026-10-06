import { PartyForm } from "@/components/finance/party-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("editCustomer");

export default async function Page({ params }: PageProps<"/sales/customers/[id]/edit">) {
  const { id } = await params;
  return <PartyForm kind="ar" partyId={id} />;
}
