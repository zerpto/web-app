import { NewVendorPage } from "@/components/dummy/vendor-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default function Page() {
  return <NewVendorPage />;
}
