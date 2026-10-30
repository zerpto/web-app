import { CashAccountDetail } from "@/components/bank/cash-account-detail";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("bankAccount");

export default async function Page({ params }: PageProps<"/accounting/bank/[id]">) {
  const { id } = await params;
  return <CashAccountDetail id={id} />;
}
