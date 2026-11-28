import { type CheckoutReturn, InvoiceDetail } from "@/components/billing/invoice-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("billingInvoice");

/** The payment gateway returns here with `?checkout=success` or `?checkout=cancelled`. */
export default async function Page({
  params,
  searchParams,
}: PageProps<"/settings/billing/invoices/[id]">) {
  const [{ id }, { checkout }] = await Promise.all([params, searchParams]);
  const result: CheckoutReturn =
    checkout === "success" || checkout === "cancelled" ? checkout : null;
  // Remount on navigation between invoices so polling state starts fresh.
  return <InvoiceDetail key={id} id={id} checkout={result} />;
}
