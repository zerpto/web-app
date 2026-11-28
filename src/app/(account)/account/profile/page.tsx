import { ProfileSettings } from "@/components/settings/profile-settings";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("profile");

export default function Page() {
  return <ProfileSettings />;
}
