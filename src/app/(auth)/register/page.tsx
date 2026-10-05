import { getTranslations } from "next-intl/server";
import { AuthHeader } from "@/components/auth/auth-header";
import { RegisterForm } from "@/components/auth/register-form";
import { AuthDivider, SocialButtons } from "@/components/auth/social-buttons";
import { TextLink } from "@/components/ui/text-link";
import { pageMetadata } from "@/i18n/metadata";

export const generateMetadata = pageMetadata("register");

export default async function RegisterPage() {
  const t = await getTranslations();

  return (
    <div className="motion-safe:animate-fade-up">
      <AuthHeader title={t("register.title")} description={t("register.description")} />

      <div className="mt-8 space-y-6">
        <SocialButtons />
        <AuthDivider>{t("social.orSignUpEmail")}</AuthDivider>
        <RegisterForm />
      </div>

      <div className="mt-8 space-y-2 text-center text-sm text-zinc-600 dark:text-zinc-400">
        <p>
          {t("register.haveAccount")} <TextLink href="/login">{t("register.signIn")}</TextLink>
        </p>
        <p className="text-xs text-zinc-500">{t("register.joiningTeam")}</p>
      </div>
    </div>
  );
}
