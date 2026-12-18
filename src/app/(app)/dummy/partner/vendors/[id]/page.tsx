import { VendorPage } from "@/components/dummy/vendor-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ params }: PageProps<"/dummy/partner/vendors/[id]">) {
  const { id: vendor } = await params;
  return <VendorPage code={decodeURIComponent(vendor)} />;
}
