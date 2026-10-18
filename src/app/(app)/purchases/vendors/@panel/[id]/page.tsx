import { PartyDetail } from "@/components/finance/party-detail";
import { SidePanel } from "@/components/ui/side-panel";

/** /purchases/vendors/[id]: the vendor beside the list, whether reached by a click or a pasted link. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <SidePanel closeHref="/purchases/vendors">
      <PartyDetail kind="ap" partyId={id} embedded />
    </SidePanel>
  );
}
