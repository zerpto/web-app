import { JournalDetail } from "@/components/finance/journal-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("journalEntry");

export default async function Page({ params }: PageProps<"/accounting/journal/[id]">) {
  const { id } = await params;
  return <JournalDetail id={id} />;
}
