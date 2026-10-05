import { JournalForm } from "@/components/finance/journal-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("newJournal");

export default function Page() {
  return <JournalForm />;
}
