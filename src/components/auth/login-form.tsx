"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { EnvelopeIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { PasswordField } from "@/components/ui/password-field";
import { TextField } from "@/components/ui/text-field";
import { TextLink } from "@/components/ui/text-link";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { login } from "@/lib/auth/auth-api";
import { ONBOARDING_PATH } from "@/lib/auth/constants";
import { applyActionError } from "@/lib/forms";
import { createLoginSchema, type LoginValues } from "@/lib/validations/auth";

export function LoginForm({ next }: { next: string }) {
  const t = useTranslations();
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createLoginSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "", remember: true },
  });

  async function onSubmit(values: LoginValues) {
    setFormError(null);
    const result = await login(values);

    if (!result.ok) {
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          email: "email",
          password: "password",
        }),
      );
      return;
    }

    toast.success(t("login.welcome", { name: result.data.name }));
    router.replace(result.data.hasTenant ? next : ONBOARDING_PATH);
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="loose:space-y-5 space-y-3.5">
      {formError && <Alert>{formError}</Alert>}

      <TextField
        label={t("fields.email")}
        type="email"
        placeholder={t("fields.emailPlaceholder")}
        icon={EnvelopeIcon}
        autoComplete="username"
        error={errors.email?.message}
        {...register("email")}
      />

      <PasswordField
        label={t("fields.password")}
        autoComplete="current-password"
        placeholder={t("fields.passwordPlaceholder")}
        error={errors.password?.message}
        {...register("password")}
      >
        {/* Below the field, so Tab goes from the email straight to the password. */}
        <div className="flex justify-end">
          <TextLink href="/forgot-password" className="text-sm">
            {t("login.forgot")}
          </TextLink>
        </div>
      </PasswordField>

      <Controller
        name="remember"
        control={control}
        render={({ field }) => (
          <CheckboxField
            name={field.name}
            checked={field.value}
            onChange={field.onChange}
            label={t("login.remember")}
          />
        )}
      />

      <Button type="submit" loading={isSubmitting} className="w-full">
        {isSubmitting ? t("login.submitting") : t("login.submit")}
      </Button>
    </form>
  );
}
