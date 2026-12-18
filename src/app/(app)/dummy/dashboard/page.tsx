import { DashboardPage } from "@/components/dummy/dashboard-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default function Page() {
  return <DashboardPage />;
}
