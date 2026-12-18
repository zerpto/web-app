import { CustomerList } from "@/components/dummy/sales/customer-list";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default function Page() {
  return <CustomerList />;
}
