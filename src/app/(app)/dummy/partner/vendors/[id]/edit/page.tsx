import { EditVendorPage } from "@/components/dummy/vendor-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ params }: PageProps<"/dummy/partner/vendors/[id]/edit">) {
  const { id: vendor } = await params;
  return <EditVendorPage code={decodeURIComponent(vendor)} />;
}
