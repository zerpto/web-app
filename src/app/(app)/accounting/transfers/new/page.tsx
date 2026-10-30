import { CashTransferForm } from "@/components/bank/cash-transfer-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("newCashTransfer");

export default function Page() {
  return <CashTransferForm />;
}
