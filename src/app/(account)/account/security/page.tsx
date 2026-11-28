import { SecuritySettings } from "@/components/settings/security-settings";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("security");

export default function Page() {
  return <SecuritySettings />;
}
