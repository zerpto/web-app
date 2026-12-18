import { EditCashAccountPage } from "@/components/dummy/cash-account-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("dummy");

export default async function Page({
  params,
}: PageProps<"/dummy/accounting/cash-accounts/[id]/edit">) {
  const { id } = await params;
  return <EditCashAccountPage id={decodeURIComponent(id)} />;
}
