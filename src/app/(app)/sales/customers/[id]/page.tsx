import { CustomerPage } from "@/components/finance/customer-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("customers");

/** /sales/customers/[id]: the customer's own page, with their orders, deliveries, invoices and payments in tabs. */
export default async function Page({ params }: PageProps<"/sales/customers/[id]">) {
  const { id } = await params;
  return <CustomerPage customerId={id} />;
}
