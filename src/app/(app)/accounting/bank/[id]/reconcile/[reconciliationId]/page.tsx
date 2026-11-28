import { ReconciliationWorkbench } from "@/components/bank/reconciliation-workbench";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("reconciliation");

export default async function Page({
  params,
  searchParams,
}: PageProps<"/accounting/bank/[id]/reconcile/[reconciliationId]">) {
  const { id, reconciliationId } = await params;
  const query = await searchParams;
  return (
    <ReconciliationWorkbench
      accountId={id}
      reconciliationId={reconciliationId}
      statementHint={firstParam(query.statement)}
    />
  );
}
