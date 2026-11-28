import { ApiKeysSettings } from "@/components/settings/api-keys-settings";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("apiKeys");

export default function Page() {
  return <ApiKeysSettings />;
}
