import { Suspense } from "react";
import { VendorList } from "@/components/dummy/vendor-list";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default function Page() {
  // The list reads `?filter=`.
  return (
    <Suspense>
      <VendorList />
    </Suspense>
  );
}
