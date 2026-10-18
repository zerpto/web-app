import { PartyDetail } from "@/components/finance/party-detail";
import { SidePanel } from "@/components/ui/side-panel";

/** Intercepts /purchases/vendors/[id] from the list: the same detail page, shown in a side panel. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <SidePanel closeHref="/purchases/vendors" fullHref={`/purchases/vendors/${encodeURIComponent(id)}`}>
      <PartyDetail kind="ap" partyId={id} embedded />
    </SidePanel>
  );
}
