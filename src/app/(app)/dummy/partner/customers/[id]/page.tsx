import { CustomerPage } from "@/components/dummy/sales/customer-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ params }: PageProps<"/dummy/partner/customers/[id]">) {
  const { id } = await params;
  return <CustomerPage code={decodeURIComponent(id)} />;
}
