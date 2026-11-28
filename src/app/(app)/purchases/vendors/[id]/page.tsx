import { VendorPage } from "@/components/finance/vendor-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("vendors");

/** /purchases/vendors/[id]: the vendor's own page, with its orders, receipts, bills and payments in tabs. */
export default async function Page({ params }: PageProps<"/purchases/vendors/[id]">) {
  const { id } = await params;
  return <VendorPage vendorId={id} />;
}
