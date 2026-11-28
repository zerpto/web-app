import { ExtensionsSettings } from "@/components/settings/extensions-settings";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("extensions");

export default function Page() {
  return <ExtensionsSettings />;
}
