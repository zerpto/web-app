import { NotificationSettings } from "@/components/settings/notification-settings";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("notifications");

export default function Page() {
  return <NotificationSettings />;
}
