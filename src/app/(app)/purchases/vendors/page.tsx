import { PartiesPage } from "@/components/finance/parties-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("vendors");

export default function Page() {
  return <PartiesPage kind="ap" />;
}
