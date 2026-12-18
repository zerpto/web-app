import { NewItemPage } from "@/components/dummy/item-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ searchParams }: PageProps<"/dummy/inventory/items/new">) {
  const { from } = await searchParams;
  const source = typeof from === "string" ? from : undefined;
  return <NewItemPage key={source ?? ""} from={source} />;
}
