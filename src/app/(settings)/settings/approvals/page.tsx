import { ApprovalRulesPage } from "@/components/approvals/approval-rules-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("approvalRules");

export default function Page() {
  return <ApprovalRulesPage />;
}
