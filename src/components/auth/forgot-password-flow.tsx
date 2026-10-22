"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeftIcon,
  EnvelopeIcon,
  EnvelopeOpenIcon,
  KeyIcon,
} from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { AuthHeader } from "@/components/auth/auth-header";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { TextField } from "@/components/ui/text-field";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { forgotPassword } from "@/lib/auth/auth-api";
import { applyActionError } from "@/lib/forms";
import { createForgotPasswordSchema, type ForgotPasswordValues } from "@/lib/validations/auth";

const RESEND_COOLDOWN_SECONDS = 30;

export function ForgotPasswordFlow() {
  const t = useTranslations("common");
  const [sentTo, setSentTo] = useState<string | null>(null);

  return (
    <div key={sentTo ?? "request"} className="motion-safe:animate-fade-up">
      {sentTo ? (
        <CheckEmailStep email={sentTo} onChangeEmail={() => setSentTo(null)} />
      ) : (
        <RequestStep onSent={setSentTo} />
      )}

      <Link
        href="/login"
        className="mt-8 inline-flex items-center gap-2 text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
      >
        <ArrowLeftIcon aria-hidden="true" className="size-4" />
        {t("backToSignIn")}
      </Link>
    </div>
  );
}

function RequestStep({ onSent }: { onSent: (email: string) => void }) {
  const t = useTranslations();
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createForgotPasswordSchema(tv), [tv]);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: ForgotPasswordValues) {
    setFormError(null);
    const result = await forgotPassword(values);

    if (!result.ok) {
      setFormError(applyActionError(result, errorMessage(result), setError, { email: "email" }));
      return;
    }

    onSent(values.email);
  }

  return (
    <>
      <AuthHeader
        icon={KeyIcon}
        title={t("forgotPassword.title")}
        description={t("forgotPassword.description")}
      />

      <form
        noValidate
        onSubmit={handleSubmit(onSubmit)}
        className="loose:space-y-5 mt-8 space-y-3.5"
      >
        {formError && <Alert>{formError}</Alert>}

        <TextField
          label={t("fields.email")}
          type="email"
          autoComplete="email"
          placeholder={t("fields.emailPlaceholder")}
          icon={EnvelopeIcon}
          autoFocus
          error={errors.email?.message}
          {...register("email")}
        />
        <Button type="submit" loading={isSubmitting} className="w-full">
          {isSubmitting ? t("forgotPassword.submitting") : t("forgotPassword.submit")}
        </Button>
      </form>
    </>
  );
}

function CheckEmailStep({ email, onChangeEmail }: { email: string; onChangeEmail: () => void }) {
  const t = useTranslations("forgotPassword");
  const errorMessage = useApiErrorMessage();
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  async function resend() {
    setResending(true);
    const result = await forgotPassword({ email });
    setResending(false);

    if (!result.ok) {
      toast.error(t("resendFailed"), { description: errorMessage(result) });
      if (result.retryAfter) setCooldown(result.retryAfter);
      return;
    }

    setCooldown(RESEND_COOLDOWN_SECONDS);
    toast.success(t("resent"), { description: t("resentBody", { email }) });
  }

  return (
    <>
      <AuthHeader
        icon={EnvelopeOpenIcon}
        title={t("checkTitle")}
        description={t.rich("checkDescription", {
          email,
          strong: (chunks) => (
            <span className="font-medium text-zinc-900 dark:text-white">{chunks}</span>
          ),
        })}
      />

      <div className="mt-8 space-y-2 text-sm text-zinc-600 dark:text-zinc-400">
        <p className="flex flex-wrap items-center gap-1">
          {t("didntGet")}
          {cooldown > 0 ? (
            <span className="tabular-nums">{t("resendIn", { seconds: cooldown })}</span>
          ) : (
            <button
              type="button"
              onClick={resend}
              disabled={resending}
              className="text-brand-600 hover:text-brand-500 dark:text-brand-400 inline-flex items-center gap-1.5 font-medium disabled:opacity-60"
            >
              {resending && <Spinner className="size-3.5" />}
              {t("resend")}
            </button>
          )}
        </p>
        <p>
          {t("wrongAddress")}{" "}
          <button
            type="button"
            onClick={onChangeEmail}
            className="text-brand-600 hover:text-brand-500 dark:text-brand-400 font-medium"
          >
            {t("useDifferent")}
          </button>
        </p>
      </div>
    </>
  );
}
