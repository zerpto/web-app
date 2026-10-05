import { WorkspaceSettings } from "@/components/settings/workspace-settings";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("workspace");

export default function Page() {
  return <WorkspaceSettings />;
}
