import { NewCustomerPage } from "@/components/dummy/sales/customer-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default function Page() {
  return <NewCustomerPage />;
}
