"use client";

import { BoltIcon, PlusIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, PageContainer, PageHeader, QueryError } from "@/components/ui/page";
import { SwitchField } from "@/components/ui/switch-field";
import { invalidateResource } from "@/lib/api/invalidate";
import { updateWebhook } from "@/lib/api/operations-api";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { ALL_EVENTS, type Webhook, WebhookDialog, WebhookSecretDialog } from "./webhook-dialogs";

/** Chips for the subscribed events: first few, then "+N". */
export function EventChips({ events, max = 3 }: { events: string[]; max?: number }) {
  const t = useTranslations("webhooks");
  if (events.includes(ALL_EVENTS)) return <Badge tone="brand">{t("allEvents")}</Badge>;
  const shown = events.slice(0, max);
  return (
    <span className="flex flex-wrap gap-1.5">
      {shown.map((event) => (
        <Badge key={event}>
          <span className="font-mono">{event}</span>
        </Badge>
      ))}
      {events.length > max && <Badge>{t("more", { count: events.length - max })}</Badge>}
    </span>
  );
}

/** /v1/webhooks: endpoints that receive signed event deliveries. */
export function WebhooksPage() {
  const t = useTranslations("webhooks");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const list = useCursorList("/v1/webhooks", { limit: 50 });
  const [creating, setCreating] = useState(false);
  const [secret, setSecret] = useState<string | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);

  async function toggle(webhook: Webhook, enabled: boolean) {
    setToggling(webhook.id);
    const result = await updateWebhook(webhook.id, { status: enabled ? "enabled" : "disabled" });
    setToggling(null);
    if (!result.ok) {
      toast.error(errorMessage(result));
      return;
    }
    await invalidateResource(queryClient, "/v1/webhooks");
    toast.success(t(enabled ? "enabledToast" : "disabledToast"));
  }

  const createButton = (
    <Button onClick={() => setCreating(true)}>
      <PlusIcon aria-hidden="true" className="size-5" />
      {t("create")}
    </Button>
  );

  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} actions={createButton} />

      {list.isPending ? (
        <div aria-busy="true" className="animate-pulse space-y-4">
          {[0, 1].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-zinc-100 dark:bg-white/5" />
          ))}
        </div>
      ) : list.isError ? (
        <Card>
          <QueryError error={list.error} onRetry={() => list.refetch()} />
        </Card>
      ) : list.rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={BoltIcon}
            title={t("empty")}
            description={t("emptyBody")}
            action={createButton}
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {list.rows.map((webhook) => (
            <Card key={webhook.id} className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href={`/settings/webhooks/${encodeURIComponent(webhook.id)}`}
                    className="hover:text-brand-700 dark:hover:text-brand-400 min-w-0 truncate font-mono text-sm font-semibold text-zinc-900 hover:underline dark:text-white"
                  >
                    {webhook.url}
                  </Link>
                  <Badge tone={webhook.status === "enabled" ? "success" : "neutral"}>
                    {t(webhook.status)}
                  </Badge>
                </div>
                {webhook.description && (
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">{webhook.description}</p>
                )}
                <EventChips events={webhook.eventTypes} />
              </div>
              <div className="flex items-center gap-4">
                <SwitchField
                  label={t("enabledSwitch")}
                  checked={webhook.status === "enabled"}
                  onChange={(on) => toggling === null && toggle(webhook, on)}
                />
                <Link
                  href={`/settings/webhooks/${encodeURIComponent(webhook.id)}`}
                  className="text-brand-700 dark:text-brand-400 shrink-0 text-sm font-medium hover:underline"
                >
                  {t("manage")}
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      {creating && (
        <WebhookDialog
          webhook={null}
          onClose={() => setCreating(false)}
          onCreated={(created) => {
            setCreating(false);
            setSecret(created.secret);
          }}
        />
      )}
      <WebhookSecretDialog secret={secret} onClose={() => setSecret(null)} />
    </PageContainer>
  );
}
