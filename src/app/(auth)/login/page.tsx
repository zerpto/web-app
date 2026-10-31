import { getTranslations } from "next-intl/server";
import { AuthHeader } from "@/components/auth/auth-header";
import { LoginForm } from "@/components/auth/login-form";
import { AuthDivider, SocialButtons } from "@/components/auth/social-buttons";
import { Alert } from "@/components/ui/alert";
import { TextLink } from "@/components/ui/text-link";
import { pageMetadata } from "@/i18n/metadata";
import { safeNextPath } from "@/lib/auth/constants";

export const generateMetadata = pageMetadata("login");

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, reason } = await searchParams;
  const t = await getTranslations();

  return (
    <div className="motion-safe:animate-fade-up">
      <AuthHeader title={t("login.title")} description={t("login.description")} />

      {reason === "session_expired" && (
        <Alert tone="info" className="mt-6">
          {t("login.sessionExpired")}
        </Alert>
      )}

      <div className="mt-8 space-y-6">
        <SocialButtons next={safeNextPath(next)} />
        <AuthDivider>{t("social.orEmail")}</AuthDivider>
        <LoginForm next={safeNextPath(next)} />
      </div>

      <p className="mt-8 text-center text-sm text-zinc-600 dark:text-zinc-400">
        {t("login.noAccount")} <TextLink href="/register">{t("login.createOne")}</TextLink>
      </p>
    </div>
  );
}
