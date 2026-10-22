import { UsagePage, type UsageTab } from "@/components/usage/usage-page";
import { pageMetadata } from "@/i18n/metadata";
import { firstParam } from "@/lib/search-params";

export const generateMetadata = pageMetadata("apiUsage");

export default async function Page({ searchParams }: PageProps<"/settings/usage">) {
  const query = await searchParams;
  const tab = firstParam(query.tab);
  return (
    <UsagePage initialTab={tab === "plans" || tab === "alerts" ? (tab as UsageTab) : "usage"} />
  );
}
