import { PartiesPage } from "@/components/finance/parties-page";

/**
 * The vendor list lives in this layout so it stays mounted (scroll, search, loaded rows) while the
 * URL moves between `/purchases/vendors` and `/purchases/vendors/[id]`. The pages below render
 * nothing: the record itself shows in the `@panel` slot beside the list.
 */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <PartiesPage kind="ap" />
      {children}
    </>
  );
}
