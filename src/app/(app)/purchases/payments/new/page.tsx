import { PaymentForm } from "@/components/finance/payment-form";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("newPayment");

export default async function Page({ searchParams }: PageProps<"/purchases/payments/new">) {
  const query = await searchParams;
  return (
    <PaymentForm
      kind="ap"
      presetInvoice={firstParam(query.invoice)}
      presetParty={firstParam(query.vendor)}
    />
  );
}
