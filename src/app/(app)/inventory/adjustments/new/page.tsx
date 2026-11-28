import { AdjustmentForm } from "@/components/inventory/adjustment-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("newAdjustment");

export default function Page() {
  return <AdjustmentForm />;
}
