"use client";

import { EnvelopeIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { AuthHeader } from "@/components/auth/auth-header";
import { RegisterForm } from "@/components/auth/register-form";
import { AuthDivider, SocialButtons } from "@/components/auth/social-buttons";
import { buttonStyles } from "@/components/ui/button";
import { TextLink } from "@/components/ui/text-link";
import Link from "next/link";

/** Sign-up, then a "check your email" step: the account can't sign in until it is verified. */
export function RegisterFlow() {
  const t = useTranslations();
  const [sentTo, setSentTo] = useState<string | null>(null);

  if (sentTo) {
    return (
      <div className="motion-safe:animate-fade-up">
        <AuthHeader
          icon={EnvelopeIcon}
          title={t("register.checkTitle")}
          description={t.rich("register.checkDescription", {
            email: sentTo,
            strong: (chunks) => (
              <strong className="font-medium text-zinc-900 dark:text-white">{chunks}</strong>
            ),
          })}
        />
        <Link href="/login" className={buttonStyles("primary", "mt-8 w-full")}>
          {t("register.continueToSignIn")}
        </Link>
      </div>
    );
  }

  return (
    <div className="motion-safe:animate-fade-up">
      <AuthHeader title={t("register.title")} description={t("register.description")} />

      <div className="mt-8 space-y-6">
        <SocialButtons />
        <AuthDivider>{t("social.orSignUpEmail")}</AuthDivider>
        <RegisterForm onRegistered={setSentTo} />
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
