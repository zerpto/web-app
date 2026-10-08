import { RoleForm } from "@/components/settings/role-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("editRole");

export default async function Page({ params }: PageProps<"/settings/roles/[id]">) {
  const { id } = await params;
  return <RoleForm roleId={id} />;
}
