"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { DocumentDuplicateIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { Badge } from "@/components/ui/badge";
import { Button, buttonStyles } from "@/components/ui/button";
import { PageHeader, QueryError } from "@/components/ui/page";
import { SelectField, type SelectOption } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { invalidateResource } from "@/lib/api/invalidate";
import { createRole, updateRole } from "@/lib/api/platform-api";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { applyActionError } from "@/lib/forms";
import { type Role, useMyPermissions, useRoles } from "@/lib/roles";
import { createRoleSchema, type RoleValues } from "@/lib/validations/platform";
import { PermissionPicker } from "./permission-picker";
import { DetailSection } from "@/components/ui/detail";

const LIST = "/settings/roles";

/**
 * Create a custom role (optionally starting from another role), edit a custom role, or view a
 * system role (read-only, with a way to clone it).
 */
export function RoleForm({ roleId, cloneFrom }: { roleId?: string; cloneFrom?: string }) {
  const t = useTranslations("roles");
  const { roles, isPending, isError, error, refetch } = useRoles();

  if (isPending) {
    return (
      <div
        aria-busy="true"
        className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (isError) {
    return (
      <div className="space-y-6">
        <BackLink href={LIST}>{t("title")}</BackLink>
        <DetailSection>
          <QueryError error={error} onRetry={() => refetch()} />
        </DetailSection>
      </div>
    );
  }

  const existing = roleId ? roles.find((role) => role.id === roleId) : undefined;
  if (roleId && !existing) {
    return (
      <div className="space-y-6">
        <BackLink href={LIST}>{t("title")}</BackLink>
        <DetailSection>
          <p className="p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
            {t("notFound")}
          </p>
        </DetailSection>
      </div>
    );
  }
  const source = existing ?? roles.find((role) => role.id === cloneFrom);
  return <RoleFormBody key={roleId ?? "new"} role={existing} source={source} roles={roles} />;
}

function RoleFormBody({ role, source, roles }: { role?: Role; source?: Role; roles: Role[] }) {
  const t = useTranslations("roles");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const mine = useMyPermissions();
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createRoleSchema(tv), [tv]);
  const readOnly = role?.type === "system";
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<RoleValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: role ? role.name : source ? `${source.name}-copy` : "",
      description: (role ?? source)?.description ?? "",
      cloneFrom: role ? "" : (source?.id ?? ""),
      permissions: (role ?? source)?.permissions ?? [],
    },
  });

  const cloneOptions: SelectOption<string>[] = useMemo(
    () => [
      { value: "", label: t("startBlank") },
      ...roles.map((r) => ({ value: r.id, label: r.name })),
    ],
    [roles, t],
  );

  async function onSubmit(values: RoleValues) {
    setFormError(null);
    const description = values.description || null;
    const result = role
      ? await updateRole(role.id, {
          name: values.name,
          description,
          permissions: values.permissions,
        })
      : await createRole({ name: values.name, description, permissions: values.permissions });

    if (!result.ok) {
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          name: "name",
          description: "description",
          permissions: "permissions",
        }),
      );
      return;
    }
    await invalidateResource(queryClient, "/v1/roles");
    toast.success(t(role ? "saved" : "created", { name: result.data.name }));
    router.push(LIST);
  }

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3">
      <BackLink href={LIST}>{t("title")}</BackLink>
      <PageHeader
        title={readOnly ? role.name : role ? t("editTitle", { name: role.name }) : t("createTitle")}
        description={readOnly ? t("systemNote") : undefined}
        actions={
          readOnly ? (
            <Link
              href={`${LIST}/new?clone=${encodeURIComponent(role.id)}`}
              className={buttonStyles("secondary")}
            >
              <DocumentDuplicateIcon aria-hidden="true" className="size-5" />
              {t("clone")}
            </Link>
          ) : undefined
        }
      />
      {formError && <Alert>{formError}</Alert>}
      {role && !readOnly && (
        <Alert tone="info">{t("editNote", { count: role.userCount ?? 0 })}</Alert>
      )}

      <DetailSection className="space-y-4 py-3 pr-(--gutter) pl-(--row-start)">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("details")}</h2>
          {readOnly && <Badge>{t("systemBadge")}</Badge>}
        </div>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <TextField
            label={t("name")}
            hint={t("nameHint")}
            autoFocus={!readOnly}
            disabled={readOnly}
            error={errors.name?.message}
            {...register("name")}
          />
          {!role && (
            <Controller
              name="cloneFrom"
              control={control}
              render={({ field }) => (
                <SelectField
                  label={t("startFrom")}
                  value={field.value}
                  onChange={(id) => {
                    field.onChange(id);
                    const from = roles.find((r) => r.id === id);
                    // Starting from a role copies its permissions into the picker below.
                    setValue("permissions", from?.permissions ?? [], { shouldDirty: true });
                  }}
                  options={cloneOptions}
                />
              )}
            />
          )}
        </div>
        <TextAreaField
          label={t("descriptionLabel")}
          rows={2}
          disabled={readOnly}
          error={errors.description?.message}
          {...register("description")}
        />
      </DetailSection>

      <DetailSection className="space-y-4 py-3 pr-(--gutter) pl-(--row-start)">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
            {t("permissions")}
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {readOnly ? t("permissionsReadOnly") : t("permissionsHint")}
          </p>
        </div>
        <Controller
          name="permissions"
          control={control}
          render={({ field }) => (
            <PermissionPicker
              value={field.value}
              onChange={(next) => field.onChange(next)}
              readOnly={readOnly}
              isLocked={(key) => !mine.has(key)}
            />
          )}
        />
        {errors.permissions?.message && (
          <p role="alert" className="text-danger-700 text-sm">
            {errors.permissions.message}
          </p>
        )}
      </DetailSection>

      {!readOnly && (
        <div className="flex justify-end gap-3">
          <Link href={LIST} className={buttonStyles("secondary")}>
            {tc("cancel")}
          </Link>
          <Button type="submit" loading={isSubmitting} disabled={Boolean(role) && !isDirty}>
            {isSubmitting ? tc("saving") : role ? tc("save") : t("createSubmit")}
          </Button>
        </div>
      )}
    </form>
  );
}
