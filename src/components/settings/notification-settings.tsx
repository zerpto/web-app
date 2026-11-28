"use client";

import type { NotificationSettings, NotificationSettingsUpdate } from "@zerpto/sdk";
import { XMarkIcon } from "@heroicons/react/16/solid";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, PageHeader, QueryError, SettingsSection } from "@/components/ui/page";
import { SwitchField } from "@/components/ui/switch-field";
import { TextField } from "@/components/ui/text-field";
import { updateNotificationSettings } from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useApiErrorMessage } from "@/lib/api/use-error-message";

type Settings = NotificationSettings;
const EVENTS = ["invoiceSent", "paymentReceived", "invoiceOverdue", "periodClosed"] as const;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** GET/PATCH /v1/notification-settings. */
export function NotificationSettings() {
  const t = useTranslations("notifications");
  const query = useApiQuery("/v1/notification-settings", {}, () =>
    sdk.notifications.getNotificationSettings(),
  );

  return (
    <div className="space-y-8">
      <PageHeader title={t("title")} description={t("description")} />
      {query.isPending ? (
        <div
          aria-busy="true"
          className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
        />
      ) : query.isError ? (
        <Card>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </Card>
      ) : (
        <SettingsForm key={JSON.stringify(query.data)} settings={query.data} />
      )}
    </div>
  );
}

function SettingsForm({ settings }: { settings: Settings }) {
  const t = useTranslations("notifications");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<Settings>(settings);
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(settings);

  function addRecipient() {
    const value = email.trim().toLowerCase();
    if (!value) return;
    if (!EMAIL.test(value)) return setEmailError(t("invalid"));
    if (draft.recipients.includes(value)) return setEmailError(t("duplicate"));
    setDraft({ ...draft, recipients: [...draft.recipients, value] });
    setEmail("");
    setEmailError(null);
  }

  async function save() {
    setSaving(true);
    setFormError(null);
    // Send only what changed.
    const body: NotificationSettingsUpdate = {};
    for (const key of EVENTS) if (draft[key] !== settings[key]) body[key] = draft[key];
    if (JSON.stringify(draft.recipients) !== JSON.stringify(settings.recipients))
      body.recipients = draft.recipients;
    const result = await updateNotificationSettings(body);
    setSaving(false);
    if (!result.ok) {
      setFormError(errorMessage(result));
      return;
    }
    await invalidateResource(queryClient, "/v1/notification-settings");
    toast.success(t("saved"));
  }

  return (
    <div className="space-y-10">
      {formError && <Alert>{formError}</Alert>}

      <SettingsSection title={t("events")} description={t("eventsBody")}>
        <Card className="divide-y divide-zinc-200 dark:divide-white/10">
          {EVENTS.map((key) => (
            <div key={key} className="p-5">
              <SwitchField
                label={t(key)}
                description={t(`${key}Body`)}
                checked={draft[key]}
                onChange={(checked) => setDraft({ ...draft, [key]: checked })}
              />
            </div>
          ))}
        </Card>
      </SettingsSection>

      <SettingsSection title={t("recipients")} description={t("recipientsBody")}>
        <Card className="space-y-4 p-6">
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              addRecipient();
            }}
            className="flex items-start gap-3"
          >
            <div className="flex-1">
              <TextField
                label={t("addLabel")}
                type="email"
                autoComplete="off"
                placeholder={t("addPlaceholder")}
                value={email}
                error={emailError ?? undefined}
                onChange={(event) => {
                  setEmail(event.target.value);
                  setEmailError(null);
                }}
              />
            </div>
            <Button type="submit" variant="secondary" className="mt-[1.625rem]">
              {t("add")}
            </Button>
          </form>
          {draft.recipients.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">{t("noRecipients")}</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {draft.recipients.map((recipient) => (
                <li
                  key={recipient}
                  className="flex items-center gap-1.5 rounded-full bg-zinc-100 py-1 pr-1.5 pl-3 text-sm text-zinc-800 dark:bg-white/10 dark:text-zinc-200"
                >
                  {recipient}
                  <button
                    type="button"
                    aria-label={t("remove", { email: recipient })}
                    onClick={() =>
                      setDraft({
                        ...draft,
                        recipients: draft.recipients.filter((r) => r !== recipient),
                      })
                    }
                    className="rounded-full p-1 text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900 dark:hover:bg-white/10 dark:hover:text-white"
                  >
                    <XMarkIcon aria-hidden="true" className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </SettingsSection>

      <div className="flex justify-end gap-3">
        <Button variant="secondary" disabled={!dirty || saving} onClick={() => setDraft(settings)}>
          {tc("cancel")}
        </Button>
        <Button disabled={!dirty} loading={saving} onClick={save}>
          {saving ? tc("saving") : tc("save")}
        </Button>
      </div>
    </div>
  );
}
