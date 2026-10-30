import { CashTransferDetail } from "@/components/bank/cash-transfer-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("cashTransfer");

export default async function Page({ params }: PageProps<"/accounting/transfers/[id]">) {
  const { id } = await params;
  return <CashTransferDetail id={id} />;
}
