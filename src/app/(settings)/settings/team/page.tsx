import { TeamSettings } from "@/components/settings/team-settings";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("team");

export default function Page() {
  return <TeamSettings />;
}
