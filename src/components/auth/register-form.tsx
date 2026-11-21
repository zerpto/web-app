"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { EnvelopeIcon, UserIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { PasswordField } from "@/components/ui/password-field";
import { PasswordStrengthMeter } from "@/components/ui/password-strength-meter";
import { TextField } from "@/components/ui/text-field";
import { TextLink } from "@/components/ui/text-link";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { register as registerAccount } from "@/lib/auth/auth-api";
import { applyActionError } from "@/lib/forms";
import {
  createRegisterSchema,
  MIN_PASSWORD_LENGTH,
  type RegisterValues,
} from "@/lib/validations/auth";

export function RegisterForm({ onRegistered }: { onRegistered: (email: string) => void }) {
  const t = useTranslations();
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createRegisterSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", password: "", terms: false },
  });
  const password = useWatch({ control, name: "password" });

  async function onSubmit(values: RegisterValues) {
    setFormError(null);
    const result = await registerAccount(values);

    if (result.ok) return onRegistered(result.data.email);

    const message = errorMessage(result);
    // The API may omit `field` for these, so pin them to the right input.
    if (result.code === "email_taken" || result.status === 409) {
      return setError("email", { type: "server", message }, { shouldFocus: true });
    }
    if (result.code === "weak_password" || (result.status === 422 && !result.details)) {
      return setError("password", { type: "server", message }, { shouldFocus: true });
    }
    setFormError(
      applyActionError(result, message, setError, {
        name: "name",
        email: "email",
        password: "password",
      }),
    );
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="loose:space-y-5 space-y-3.5">
      {formError && <Alert>{formError}</Alert>}

      <TextField
        label={t("fields.fullName")}
        placeholder={t("fields.fullNamePlaceholder")}
        icon={UserIcon}
        error={errors.name?.message}
        {...register("name")}
      />

      <TextField
        label={t("fields.workEmail")}
        type="email"
        placeholder={t("fields.emailPlaceholder")}
        icon={EnvelopeIcon}
        error={errors.email?.message}
        {...register("email")}
      />

      <PasswordField
        label={t("fields.password")}
        autoComplete="new-password"
        placeholder={t("fields.createPasswordPlaceholder")}
        hint={t("fields.passwordHint", { min: MIN_PASSWORD_LENGTH })}
        error={errors.password?.message}
        {...register("password")}
      >
        {password && <PasswordStrengthMeter password={password} />}
      </PasswordField>

      <Controller
        name="terms"
        control={control}
        render={({ field }) => (
          <CheckboxField
            name={field.name}
            checked={field.value}
            onChange={field.onChange}
            error={errors.terms?.message}
            label={t.rich("register.terms", {
              terms: (chunks) => <TextLink href="#">{chunks}</TextLink>,
              privacy: (chunks) => <TextLink href="#">{chunks}</TextLink>,
            })}
          />
        )}
      />

      <Button type="submit" loading={isSubmitting} className="w-full">
        {isSubmitting ? t("register.submitting") : t("register.submit")}
      </Button>
    </form>
  );
}
