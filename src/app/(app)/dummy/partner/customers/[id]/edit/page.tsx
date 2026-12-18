import { EditCustomerPage } from "@/components/dummy/sales/customer-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ params }: PageProps<"/dummy/partner/customers/[id]/edit">) {
  const { id } = await params;
  return <EditCustomerPage code={decodeURIComponent(id)} />;
}
