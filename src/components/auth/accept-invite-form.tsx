"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { UserIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { InvalidLink } from "@/components/auth/invalid-link";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/password-field";
import { PasswordStrengthMeter } from "@/components/ui/password-strength-meter";
import { TextField } from "@/components/ui/text-field";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { linkProblem } from "@/lib/auth/errors";
import { acceptInvite, acceptInviteExisting } from "@/lib/auth/auth-api";
import { useSession } from "@/lib/auth/token-store";
import { DEFAULT_REDIRECT } from "@/lib/auth/constants";
import { TextLink } from "@/components/ui/text-link";
import { applyActionError } from "@/lib/forms";
import {
  createAcceptInviteSchema,
  MIN_PASSWORD_LENGTH,
  type AcceptInviteValues,
} from "@/lib/validations/auth";

export function AcceptInviteForm({ token }: { token: string }) {
  const t = useTranslations();
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const router = useRouter();
  const [linkError, setLinkError] = useState<"invalid_token" | "token_expired" | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [hasAccount, setHasAccount] = useState(false);
  const schema = useMemo(() => createAcceptInviteSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: "", password: "", confirmPassword: "" },
  });
  const password = useWatch({ control, name: "password" });

  async function onSubmit(values: AcceptInviteValues) {
    setFormError(null);
    const result = await acceptInvite(token, values);

    if (result.ok) {
      toast.success(t("acceptInvite.welcome", { name: result.data.name.split(" ")[0] }));
      router.replace(DEFAULT_REDIRECT);
      return;
    }
    const link = linkProblem(result);
    if (link) return setLinkError(link);
    // The invited email already has an account: join with it instead of creating another.
    if (result.code === "account_exists" || result.status === 409) return setHasAccount(true);
    const message = errorMessage(result);
    if (result.code === "weak_password" || (result.status === 422 && !result.details)) {
      return setError("password", { type: "server", message }, { shouldFocus: true });
    }
    setFormError(
      applyActionError(result, message, setError, { name: "name", password: "password" }),
    );
  }

  if (linkError) return <InvitationLinkError expired={linkError === "token_expired"} />;
  if (hasAccount) return <JoinWithAccount token={token} />;

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="loose:space-y-5 space-y-3.5">
      {formError && <Alert>{formError}</Alert>}

      <TextField
        label={t("fields.fullName")}
        placeholder={t("fields.fullNamePlaceholder")}
        icon={UserIcon}
        autoFocus
        error={errors.name?.message}
        {...register("name")}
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

      <PasswordField
        label={t("fields.confirmPassword")}
        autoComplete="new-password"
        placeholder={t("fields.confirmPasswordPlaceholder")}
        error={errors.confirmPassword?.message}
        {...register("confirmPassword")}
      />

      <Button type="submit" loading={isSubmitting} className="w-full">
        {isSubmitting ? t("acceptInvite.submitting") : t("acceptInvite.submit")}
      </Button>
    </form>
  );
}

export function InvitationLinkError({ expired = false }: { expired?: boolean }) {
  const t = useTranslations("acceptInvite");

  return (
    <InvalidLink
      title={expired ? t("expiredTitle") : t("invalidTitle")}
      description={expired ? t("expiredDescription") : t("invalidDescription")}
    />
  );
}

/**
 * The invited email already has an account: sign in with it, then join the workspace from here.
 * The session stays on the current workspace; the person switches from the workspace menu.
 */
function JoinWithAccount({ token }: { token: string }) {
  const t = useTranslations("acceptInvite");
  const errorMessage = useApiErrorMessage();
  const router = useRouter();
  const session = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function join() {
    setBusy(true);
    setError(null);
    const result = await acceptInviteExisting(token);
    if (result.ok) {
      toast.success(t("joined"));
      router.replace(DEFAULT_REDIRECT);
      return;
    }
    setBusy(false);
    setError(errorMessage(result));
  }

  return (
    <div className="space-y-4">
      <Alert tone="info">{t("hasAccount")}</Alert>
      {error && <Alert>{error}</Alert>}
      {session ? (
        <Button onClick={join} loading={busy} className="w-full">
          {t("join")}
        </Button>
      ) : (
        <TextLink
          href={`/login?next=${encodeURIComponent(`/accept-invite?token=${token}`)}`}
          variant="primary"
          className="w-full justify-center"
        >
          {t("signInToJoin")}
        </TextLink>
      )}
    </div>
  );
}
