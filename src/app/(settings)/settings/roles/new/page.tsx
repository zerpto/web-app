import { RoleForm } from "@/components/settings/role-form";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("newRole");

export default async function Page({ searchParams }: PageProps<"/settings/roles/new">) {
  const { clone } = await searchParams;
  return <RoleForm cloneFrom={typeof clone === "string" ? clone : undefined} />;
}
