import { ApprovalsPage } from "@/components/approvals/approvals-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("approvals");

export default function Page() {
  return <ApprovalsPage />;
}
