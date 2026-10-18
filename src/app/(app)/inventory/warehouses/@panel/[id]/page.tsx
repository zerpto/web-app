import { WarehouseDetail } from "@/components/inventory/warehouse-detail";
import { SidePanel } from "@/components/ui/side-panel";

/** /inventory/warehouses/[id]: the record beside the list, whether reached by a click or a pasted link. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <SidePanel closeHref="/inventory/warehouses">
      <WarehouseDetail warehouseId={id} embedded />
    </SidePanel>
  );
}
