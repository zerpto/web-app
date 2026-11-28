"use client";

import { useTranslations } from "next-intl";
import { DetailMeta } from "@/components/ui/detail";
import { Card, PageHeader, QueryError, SettingsSection } from "@/components/ui/page";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";

/**
 * GET /v1/auth/me: who is signed in. Read-only: the API has no call for a person to change their
 * own name or email yet (a workspace admin can change the name from Team).
 */
export function ProfileSettings() {
  const t = useTranslations("profile");
  const { data, isPending, isError, error, refetch } = useApiQuery("/v1/auth/me", {}, () =>
    sdk.authentication.getMe(),
  );

  return (
    <div className="space-y-8">
      <PageHeader title={t("title")} description={t("description")} />
      {isPending ? (
        <div
          aria-busy="true"
          className="h-40 animate-pulse rounded-2xl bg-zinc-200/60 dark:bg-white/5"
        />
      ) : isError ? (
        <Card>
          <QueryError error={error} onRetry={() => refetch()} />
        </Card>
      ) : (
        <>
          <SettingsSection title={t("details")} description={t("detailsBody")}>
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <DetailMeta label={t("name")}>{data.user.name}</DetailMeta>
              <DetailMeta label={t("email")}>{data.user.email}</DetailMeta>
            </dl>
          </SettingsSection>
          <SettingsSection title={t("workspace")} description={t("workspaceBody")}>
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <DetailMeta label={t("workspaceName")}>{data.tenant.name}</DetailMeta>
              <DetailMeta label={t("roles")}>
                {data.tenant.roles.length > 0 ? data.tenant.roles.join(", ") : "—"}
              </DetailMeta>
            </dl>
          </SettingsSection>
        </>
      )}
    </div>
  );
}
