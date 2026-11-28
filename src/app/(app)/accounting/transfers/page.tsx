import { CashTransferPage } from "@/components/bank/cash-transfer-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("cashTransfers");

export default function Page() {
  return <CashTransferPage />;
}
