import { PaymentsPage } from "@/components/finance/payments-page";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("purchasePayments");

export default async function Page({ searchParams }: PageProps<"/purchases/payments">) {
  const query = await searchParams;
  return <PaymentsPage kind="ap" initialParty={firstParam(query.vendor)} />;
}
