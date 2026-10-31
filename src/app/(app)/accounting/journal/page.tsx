import { JournalPage } from "@/components/finance/journal-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("journal");

export default function Page() {
  return <JournalPage />;
}
