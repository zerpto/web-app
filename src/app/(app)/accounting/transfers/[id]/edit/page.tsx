import { CashTransferForm } from "@/components/bank/cash-transfer-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("editCashTransfer");

export default async function Page({ params }: PageProps<"/accounting/transfers/[id]/edit">) {
  const { id } = await params;
  return <CashTransferForm transferId={id} />;
}
