import { CashAccountPage } from "@/components/dummy/cash-account-page";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({ params }: PageProps<"/dummy/accounting/cash-accounts/[id]">) {
  const { id } = await params;
  return <CashAccountPage id={decodeURIComponent(id)} />;
}
