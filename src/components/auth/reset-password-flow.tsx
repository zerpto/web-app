"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircleIcon, LockClosedIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { AuthHeader } from "@/components/auth/auth-header";
import { InvalidLink } from "@/components/auth/invalid-link";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/password-field";
import { PasswordStrengthMeter } from "@/components/ui/password-strength-meter";
import { TextLink } from "@/components/ui/text-link";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { linkProblem } from "@/lib/auth/errors";
import { resetPassword } from "@/lib/auth/auth-api";
import { applyActionError } from "@/lib/forms";
import {
  createResetPasswordSchema,
  MIN_PASSWORD_LENGTH,
  type ResetPasswordValues,
} from "@/lib/validations/auth";

type Step = "form" | "done" | "invalid_token" | "token_expired";

export function ResetPasswordFlow({ token }: { token: string | null }) {
  const t = useTranslations("resetPassword");
  const [step, setStep] = useState<Step>(token ? "form" : "invalid_token");

  if (step === "invalid_token" || step === "token_expired") {
    const expired = step === "token_expired";
    return (
      <InvalidLink
        title={expired ? t("expiredTitle") : t("invalidTitle")}
        description={expired ? t("expiredDescription") : t("invalidDescription")}
        action={{ href: "/forgot-password", label: t("requestNew") }}
      />
    );
  }

  return (
    <div key={step} className="motion-safe:animate-fade-up">
      {step === "done" ? <SuccessStep /> : <ResetForm token={token ?? ""} onResult={setStep} />}
    </div>
  );
}

function ResetForm({ token, onResult }: { token: string; onResult: (step: Step) => void }) {
  const t = useTranslations();
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createResetPasswordSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { password: "", confirmPassword: "" },
  });
  const password = useWatch({ control, name: "password" });

  async function onSubmit(values: ResetPasswordValues) {
    setFormError(null);
    const result = await resetPassword(token, values);

    if (result.ok) return onResult("done");
    const link = linkProblem(result);
    if (link) return onResult(link);
    const message = errorMessage(result);
    if (result.code === "weak_password" || (result.status === 422 && !result.details)) {
      return setError("password", { type: "server", message }, { shouldFocus: true });
    }
    setFormError(applyActionError(result, message, setError, { new_password: "password" }));
  }

  return (
    <>
      <AuthHeader
        icon={LockClosedIcon}
        title={t("resetPassword.title")}
        description={t("resetPassword.description")}
      />

      <form
        noValidate
        onSubmit={handleSubmit(onSubmit)}
        className="loose:space-y-5 mt-8 space-y-3.5"
      >
        {formError && <Alert>{formError}</Alert>}

        <PasswordField
          label={t("resetPassword.newPassword")}
          autoComplete="new-password"
          placeholder={t("resetPassword.newPasswordPlaceholder")}
          hint={t("fields.passwordHint", { min: MIN_PASSWORD_LENGTH })}
          autoFocus
          error={errors.password?.message}
          {...register("password")}
        >
          {password && <PasswordStrengthMeter password={password} />}
        </PasswordField>

        <PasswordField
          label={t("resetPassword.confirmNew")}
          autoComplete="new-password"
          placeholder={t("resetPassword.confirmNewPlaceholder")}
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />

        <Button type="submit" loading={isSubmitting} className="w-full">
          {isSubmitting ? t("resetPassword.submitting") : t("resetPassword.submit")}
        </Button>
      </form>

      <p className="mt-8 text-center text-sm text-zinc-600 dark:text-zinc-400">
        {t("resetPassword.remembered")}{" "}
        <TextLink href="/login">{t("common.backToSignIn")}</TextLink>
      </p>
    </>
  );
}

function SuccessStep() {
  const t = useTranslations("resetPassword");

  return (
    <>
      <AuthHeader
        icon={CheckCircleIcon}
        tone="success"
        title={t("doneTitle")}
        description={t("doneDescription")}
      />
      <TextLink href="/login" variant="primary" className="mt-8 w-full">
        {t("continue")}
      </TextLink>
    </>
  );
}
