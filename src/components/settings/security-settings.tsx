"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PageHeader, SettingsSection } from "@/components/ui/page";
import { PasswordField } from "@/components/ui/password-field";
import { PasswordStrengthMeter } from "@/components/ui/password-strength-meter";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { changePassword } from "@/lib/auth/auth-api";
import { applyActionError } from "@/lib/forms";
import {
  createChangePasswordSchema,
  MIN_PASSWORD_LENGTH,
  type ChangePasswordValues,
} from "@/lib/validations/auth";

/** POST /v1/auth/change-password */
export function SecuritySettings() {
  const t = useTranslations();
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createChangePasswordSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: "", password: "", confirmPassword: "" },
  });
  const password = useWatch({ control, name: "password" });

  async function onSubmit(values: ChangePasswordValues) {
    setFormError(null);
    const result = await changePassword(values);

    if (result.ok) {
      reset();
      toast.success(t("security.changed"));
      return;
    }
    // The API answers 401 for a wrong current password.
    if (result.code === "invalid_credentials" || result.status === 401) {
      return setError(
        "currentPassword",
        { type: "server", message: t("security.wrongCurrent") },
        { shouldFocus: true },
      );
    }
    const message = errorMessage(result);
    if (result.code === "weak_password" || (result.status === 422 && !result.details)) {
      return setError("password", { type: "server", message }, { shouldFocus: true });
    }
    setFormError(
      applyActionError(result, message, setError, {
        current_password: "currentPassword",
        new_password: "password",
      }),
    );
  }

  return (
    <div className="space-y-8">
      <PageHeader title={t("security.title")} description={t("security.description")} />

      <SettingsSection
        title={t("security.changePassword")}
        description={t("security.changePasswordBody")}
      >
        <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
          {formError && <Alert>{formError}</Alert>}
          <PasswordField
            label={t("security.currentPassword")}
            autoComplete="current-password"
            error={errors.currentPassword?.message}
            {...register("currentPassword")}
          />
          <PasswordField
            label={t("security.newPassword")}
            autoComplete="new-password"
            hint={t("fields.passwordHint", { min: MIN_PASSWORD_LENGTH })}
            error={errors.password?.message}
            {...register("password")}
          >
            {password && <PasswordStrengthMeter password={password} />}
          </PasswordField>
          <PasswordField
            label={t("security.confirmNew")}
            autoComplete="new-password"
            error={errors.confirmPassword?.message}
            {...register("confirmPassword")}
          />
          <div className="flex justify-end">
            <Button type="submit" loading={isSubmitting}>
              {isSubmitting ? t("security.submitting") : t("security.submit")}
            </Button>
          </div>
        </form>
      </SettingsSection>
    </div>
  );
}
