import { JournalPage } from "@/components/finance/journal-page";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("journal");

export default async function Page({ searchParams }: PageProps<"/accounting/journal">) {
  const query = await searchParams;
  return <JournalPage initialAccount={firstParam(query.account)} />;
}
