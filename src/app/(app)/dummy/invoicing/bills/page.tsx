import { BillList } from "@/components/dummy/bill-list";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default function Page() {
  return <BillList />;
}
