import { NewPaymentPage } from "@/components/dummy/payment-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ searchParams }: PageProps<"/dummy/payment/ap/new">) {
  const { source } = await searchParams;
  return <NewPaymentPage source={typeof source === "string" ? source : undefined} />;
}
