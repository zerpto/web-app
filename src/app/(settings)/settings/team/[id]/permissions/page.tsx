import { UserPermissions } from "@/components/settings/user-permissions";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("userPermissions");

export default async function Page({ params }: PageProps<"/settings/team/[id]/permissions">) {
  const { id } = await params;
  return <UserPermissions userId={id} />;
}
