import { TransferForm } from "@/components/inventory/transfer-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("newTransfer");

export default function Page() {
  return <TransferForm />;
}
