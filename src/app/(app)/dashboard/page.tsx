import { DashboardView } from "@/components/dashboard/dashboard-view";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dashboard");

export default function DashboardPage() {
  return <DashboardView />;
}
