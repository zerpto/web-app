import { PaymentForm } from "@/components/finance/payment-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("editPayment");

export default async function Page({ params }: PageProps<"/purchases/payments/[id]/edit">) {
  const { id } = await params;
  return <PaymentForm kind="ap" paymentId={id} />;
}
