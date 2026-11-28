import { WarehousesPage } from "@/components/inventory/warehouses-page";

/**
 * The list lives in this layout so it stays mounted (scroll, search, loaded rows) while the URL
 * moves between `/inventory/warehouses` and `/inventory/warehouses/[id]`. The pages below render nothing: the record
 * itself shows in the `@panel` slot beside the list.
 */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <WarehousesPage />
      {children}
    </>
  );
}
