import { ApprovalsInbox } from "@/components/dummy/approvals-inbox";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default function Page() {
  return <ApprovalsInbox />;
}
