import { SidePanelLayout } from "@/components/ui/side-panel";

/** The list, with the detail panel (`@panel`) beside it when a row is opened. */
export default function Layout({ children, panel }: LayoutProps<"/catalog/items">) {
  return <SidePanelLayout panel={panel}>{children}</SidePanelLayout>;
}
