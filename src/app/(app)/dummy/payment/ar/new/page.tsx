import { NewSalesPage } from "@/components/dummy/sales/sales-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ searchParams }: PageProps<"/dummy/payment/ar/new">) {
  const { source } = await searchParams;
  return <NewSalesPage kind="payment" source={typeof source === "string" ? source : undefined} />;
}
