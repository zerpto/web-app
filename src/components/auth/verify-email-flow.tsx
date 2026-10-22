"use client";

import { CheckCircleIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AuthHeader } from "@/components/auth/auth-header";
import { InvalidLink } from "@/components/auth/invalid-link";
import { buttonStyles } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { verifyEmail } from "@/lib/auth/auth-api";

type Step = "verifying" | "done" | "invalid_token" | "token_expired" | "failed";

export function VerifyEmailFlow({ token }: { token: string | null }) {
  const t = useTranslations("verifyEmail");
  const errorMessage = useApiErrorMessage();
  const [step, setStep] = useState<Step>(token ? "verifying" : "invalid_token");
  const [message, setMessage] = useState("");
  // The token is single use, so it must be sent once even if the effect runs twice (Strict Mode).
  const sent = useRef(false);

  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true;
    verifyEmail(token).then((result) => {
      if (result.ok) return setStep("done");
      if (result.code === "invalid_token" || result.code === "token_expired") {
        return setStep(result.code);
      }
      setMessage(errorMessage(result));
      setStep("failed");
    });
  }, [token, errorMessage]);

  if (step === "verifying") {
    return (
      <div className="flex flex-col items-center gap-3 py-12 text-sm text-zinc-600 dark:text-zinc-400">
        <Spinner className="size-6 text-zinc-400" />
        {t("verifying")}
      </div>
    );
  }

  if (step === "done") {
    return (
      <div className="motion-safe:animate-fade-up">
        <AuthHeader
          icon={CheckCircleIcon}
          title={t("doneTitle")}
          description={t("doneDescription")}
        />
        <Link href="/login" className={buttonStyles("primary", "mt-8 w-full")}>
          {t("continue")}
        </Link>
      </div>
    );
  }

  if (step === "failed") return <InvalidLink title={t("failedTitle")} description={message} />;

  const expired = step === "token_expired";
  return (
    <InvalidLink
      title={expired ? t("expiredTitle") : t("invalidTitle")}
      description={expired ? t("expiredDescription") : t("invalidDescription")}
    />
  );
}
