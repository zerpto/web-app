import { RolesSettings } from "@/components/settings/roles-settings";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("roles");

export default function Page() {
  return <RolesSettings />;
}
