import { PreferencesSettings } from "@/components/settings/preferences-settings";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("preferences");

export default function Page() {
  return <PreferencesSettings />;
}
