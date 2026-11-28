import { getTranslations } from "next-intl/server";
import { AcceptInviteForm, InvitationLinkError } from "@/components/auth/accept-invite-form";
import { AuthHeader } from "@/components/auth/auth-header";
import { TextLink } from "@/components/ui/text-link";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("acceptInvite");

/** Linked from the invitation email as `/accept-invite?token=…`. */
export default async function AcceptInvitePage({ searchParams }: PageProps<"/accept-invite">) {
  const { token } = await searchParams;
  const t = await getTranslations("acceptInvite");

  if (typeof token !== "string" || !token) return <InvitationLinkError />;

  return (
    <div className="motion-safe:animate-fade-up">
      <AuthHeader title={t("title")} description={t("description")} />

      <div className="mt-8">
        <AcceptInviteForm token={token} />
      </div>

      <p className="mt-8 text-center text-sm text-zinc-600 dark:text-zinc-400">
        {t("haveAccount")} <TextLink href="/login">{t("signIn")}</TextLink>
      </p>
    </div>
  );
}
