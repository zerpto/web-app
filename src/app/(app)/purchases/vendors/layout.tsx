import { SidePanelLayout } from "@/components/ui/side-panel";

/** The vendor list, with the detail panel (`@panel`) beside it when a row is opened. */
export default function Layout({ children, panel }: LayoutProps<"/purchases/vendors">) {
  return <SidePanelLayout panel={panel}>{children}</SidePanelLayout>;
}
