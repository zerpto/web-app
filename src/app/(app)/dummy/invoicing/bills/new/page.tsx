import { NewBillPage } from "@/components/dummy/bill-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ searchParams }: PageProps<"/dummy/invoicing/bills/new">) {
  const { source } = await searchParams;
  return <NewBillPage source={typeof source === "string" ? source : undefined} />;
}
