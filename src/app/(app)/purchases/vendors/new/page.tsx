import { PartyForm } from "@/components/finance/party-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("newVendor");

export default function Page() {
  return <PartyForm kind="ap" />;
}
