import { PaymentsPage } from "@/components/finance/payments-page";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("salesPayments");

export default async function Page({ searchParams }: PageProps<"/sales/payments">) {
  const query = await searchParams;
  return <PaymentsPage kind="ar" initialParty={firstParam(query.customer)} />;
}
