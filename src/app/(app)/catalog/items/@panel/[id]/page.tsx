import { ItemDetail } from "@/components/finance/item-detail";
import { SidePanel } from "@/components/ui/side-panel";

/** /catalog/items/[id]: the record beside the list, whether reached by a click or a pasted link. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <SidePanel closeHref="/catalog/items">
      <ItemDetail itemId={id} embedded />
    </SidePanel>
  );
}
