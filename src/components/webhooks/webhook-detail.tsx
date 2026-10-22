"use client";

import type { WebhookDelivery } from "@zerpto/sdk";
import {
  ArrowPathIcon,
  PaperAirplaneIcon,
  PencilSquareIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { BackLink } from "@/components/ui/back-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { type Column, DataTable } from "@/components/ui/data-table";
import { DetailSection, DetailSplit, detailStyles } from "@/components/ui/detail";
import { EmptyState, QueryError } from "@/components/ui/page";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { SelectField } from "@/components/ui/select-field";
import { SwitchField } from "@/components/ui/switch-field";
import { invalidateResource } from "@/lib/api/invalidate";
import {
  deleteWebhook,
  rotateWebhookSecret,
  testWebhook,
  updateWebhook,
} from "@/lib/api/operations-api";
import { useApiQuery } from "@/lib/api/query";
import { sdk } from "@/lib/api/sdk";
import { useAllRows, useCursorList } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useDocActions } from "@/lib/use-doc-actions";
import { EventChips } from "./webhooks-page";
import { ALL_EVENTS, SignatureGuide, WebhookDialog, WebhookSecretDialog } from "./webhook-dialogs";

type Delivery = WebhookDelivery;
const statusTone = { pending: "warning", succeeded: "success", failed: "neutral" } as const;

/** One endpoint: settings, signing secret, a test button and the delivery log. */
export function WebhookDetail({ id }: { id: string }) {
  const t = useTranslations("webhooks");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const query = useApiQuery("/v1/webhooks/{id}", { id }, (request) =>
    sdk.webhooks.getWebhook(request),
  );
  const { run, busy } = useDocActions();
  const [editing, setEditing] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [secret, setSecret] = useState<string | null>(null);

  if (query.isPending)
    return (
      <div
        aria-busy="true"
        className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  if (query.isError) {
    return (
      <div className="space-y-3">
        <BackLink href="/settings/webhooks">{t("title")}</BackLink>
        <DetailSection>
          <QueryError error={query.error} onRetry={() => query.refetch()} />
        </DetailSection>
      </div>
    );
  }
  const webhook = query.data;

  async function toggle(enabled: boolean) {
    const result = await updateWebhook(id, { status: enabled ? "enabled" : "disabled" });
    if (!result.ok) {
      toast.error(errorMessage(result));
      return;
    }
    await invalidateResource(queryClient, "/v1/webhooks");
    toast.success(t(enabled ? "enabledToast" : "disabledToast"));
  }

  return (
    <div className="space-y-3">
      <BackLink href="/settings/webhooks">{t("title")}</BackLink>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="min-w-0 truncate font-mono text-xl font-semibold tracking-tight text-zinc-900 dark:text-white">
              {webhook.url}
            </h1>
            <Badge tone={webhook.status === "enabled" ? "success" : "neutral"}>
              {t(webhook.status)}
            </Badge>
          </div>
          {webhook.description && (
            <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">{webhook.description}</p>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => setEditing(true)}>
            <PencilSquareIcon aria-hidden="true" className="size-5" />
            {t("edit")}
          </Button>
          <Button variant="secondary" onClick={() => setDeleting(true)}>
            <TrashIcon aria-hidden="true" className="size-5" />
            {t("delete")}
          </Button>
        </div>
      </div>

      <DetailSplit>
        <div className={`${detailStyles.block} space-y-3`}>
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
            {t("subscriptions")}
          </h2>
          <EventChips events={webhook.eventTypes} max={8} />
          <div className="border-t border-zinc-200 pt-4 dark:border-white/10">
            <SwitchField
              label={t("enabledSwitch")}
              description={t("enabledBody")}
              checked={webhook.status === "enabled"}
              onChange={toggle}
            />
          </div>
        </div>

        <div className={`${detailStyles.block} space-y-3`}>
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
            {t("secretSection")}
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{t("secretSectionBody")}</p>
          <Button variant="secondary" onClick={() => setRotating(true)}>
            <ArrowPathIcon aria-hidden="true" className="size-5" />
            {t("rotate")}
          </Button>
        </div>
      </DetailSplit>

      <SignatureGuide />

      <TestPanel id={id} eventTypes={webhook.eventTypes} />
      <Deliveries id={id} />

      {editing && <WebhookDialog webhook={webhook} onClose={() => setEditing(false)} />}
      <WebhookSecretDialog secret={secret} rotated onClose={() => setSecret(null)} />
      <ConfirmDialog
        open={rotating}
        onClose={() => setRotating(false)}
        title={t("rotateTitle")}
        description={t("rotateBody")}
        confirmLabel={t("rotateSubmit")}
        onConfirm={async () => {
          const result = await run("rotate", (key) => rotateWebhookSecret(id, key));
          if (!result.ok) return false;
          setSecret(result.data.secret);
          return true;
        }}
      />
      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title={t("deleteTitle")}
        description={t("deleteBody")}
        confirmLabel={t("deleteSubmit")}
        onConfirm={async () => {
          const result = await deleteWebhook(id);
          if (!result.ok) {
            toast.error(errorMessage(result));
            return false;
          }
          await invalidateResource(queryClient, "/v1/webhooks");
          toast.success(t("deletedToast"));
          router.push("/settings/webhooks");
          return true;
        }}
      />
      {busy === "rotate" && (
        <span className="sr-only" role="status">
          {t("rotating")}
        </span>
      )}
    </div>
  );
}

function TestPanel({ id, eventTypes }: { id: string; eventTypes: string[] }) {
  const t = useTranslations("webhooks");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const known = useAllRows("/v1/webhook-event-types");
  const choices = eventTypes.includes(ALL_EVENTS) ? known.rows.map((row) => row.type) : eventTypes;
  const [eventType, setEventType] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Delivery | null>(null);

  async function send() {
    setPending(true);
    setError(null);
    const response = await testWebhook(id, eventType || undefined);
    setPending(false);
    if (!response.ok) {
      setError(errorMessage(response));
      return;
    }
    setResult(response.data);
    await invalidateResource(queryClient, "/v1/webhooks");
  }

  return (
    <DetailSection className={`${detailStyles.block} space-y-3`}>
      <div>
        <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("testTitle")}</h2>
        <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">{t("testBody")}</p>
      </div>
      {error && <Alert>{error}</Alert>}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="w-full sm:max-w-sm">
          <SelectField
            label={t("testEvent")}
            value={eventType}
            onChange={setEventType}
            options={[
              { value: "", label: t("testDefault") },
              ...choices.map((value) => ({ value, label: value })),
            ]}
          />
        </div>
        <Button onClick={send} loading={pending}>
          <PaperAirplaneIcon aria-hidden="true" className="size-5" />
          {t("testSend")}
        </Button>
      </div>
      {result && (
        <div
          role="status"
          className={clsx(
            "rounded-xl p-4 text-sm ring-1 ring-inset",
            result.status === "succeeded"
              ? "bg-accent-50/60 ring-accent-200 dark:bg-accent-500/10 dark:ring-accent-500/20"
              : "bg-danger-50/60 ring-danger-200 dark:bg-danger-500/10 dark:ring-danger-500/20",
          )}
        >
          <p className="font-semibold text-zinc-900 dark:text-white">
            {result.status === "succeeded" ? t("testOk") : t("testFailed")}
          </p>
          <p className="mt-1 text-zinc-600 dark:text-zinc-300">
            {result.responseStatus
              ? t("testResponse", { status: result.responseStatus })
              : t("testNoResponse")}
            {result.error ? ` · ${result.error}` : ""}
          </p>
        </div>
      )}
    </DetailSection>
  );
}

function Deliveries({ id }: { id: string }) {
  const t = useTranslations("webhooks");
  const format = useFormatter();
  const types = useAllRows("/v1/webhook-event-types");
  const [status, setStatus] = useState<Delivery["status"] | "all">("all");
  const [eventType, setEventType] = useState("");
  const list = useCursorList("/v1/webhooks/{id}/deliveries", {
    limit: 25,
    pathParams: { id },
    filters: { ...(status !== "all" && { status }), ...(eventType && { eventType: eventType }) },
  });

  const when = (value?: Date | null) =>
    value ? format.dateTime(value, { dateStyle: "medium", timeStyle: "short" }) : "—";

  const columns: Column<Delivery>[] = [
    {
      id: "event",
      header: t("event"),
      cell: (row) => (
        <div className="min-w-0">
          <p className="font-mono text-xs font-medium text-zinc-900 dark:text-white">
            {row.eventType}
          </p>
          <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">{row.eventId}</p>
        </div>
      ),
    },
    {
      id: "status",
      header: t("deliveryStatus"),
      cell: (row) => (
        <Badge tone={statusTone[row.status]}>{t(`deliveryStatuses.${row.status}`)}</Badge>
      ),
    },
    {
      id: "attempts",
      header: t("attempts"),
      align: "right",
      hideBelow: "sm",
      cell: (row) => row.attempts,
    },
    {
      id: "response",
      header: t("response"),
      align: "right",
      hideBelow: "md",
      cell: (row) => row.responseStatus ?? "—",
    },
    {
      id: "last",
      header: t("lastAttempt"),
      hideBelow: "lg",
      cell: (row) => when(row.lastAttemptAt),
    },
    {
      id: "next",
      header: t("nextAttempt"),
      hideBelow: "xl",
      cell: (row) => (row.status === "pending" ? when(row.nextAttemptAt) : "—"),
    },
    {
      id: "error",
      header: t("error"),
      hideBelow: "lg",
      cell: (row) => (
        <span
          className="block max-w-56 truncate text-zinc-600 dark:text-zinc-300"
          title={row.error ?? undefined}
        >
          {row.error ?? "—"}
        </span>
      ),
    },
  ];

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">{t("deliveries")}</h2>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <SegmentedControl
          label={t("deliveryStatus")}
          value={status}
          onChange={setStatus}
          options={[
            { value: "all", label: t("all") },
            { value: "succeeded", label: t("deliveryStatuses.succeeded") },
            { value: "failed", label: t("deliveryStatuses.failed") },
            { value: "pending", label: t("deliveryStatuses.pending") },
          ]}
        />
        <div className="w-full lg:max-w-xs">
          <SelectField
            label={t("event")}
            value={eventType}
            onChange={setEventType}
            options={[
              { value: "", label: t("allEventTypes") },
              ...types.rows.map((row) => ({ value: row.type, label: row.type })),
            ]}
          />
        </div>
      </div>
      <DataTable
        list={list}
        columns={columns}
        rowKey={(row) => row.id}
        filtered={status !== "all" || Boolean(eventType)}
        empty={
          <EmptyState
            icon={PaperAirplaneIcon}
            title={t("noDeliveries")}
            description={t("noDeliveriesBody")}
          />
        }
      />
    </section>
  );
}
