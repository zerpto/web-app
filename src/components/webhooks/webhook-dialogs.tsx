"use client";

import type { Webhook, WebhookWithSecret } from "@zerpto/sdk";
export type { Webhook, WebhookWithSecret } from "@zerpto/sdk";
import { zodResolver } from "@hookform/resolvers/zod";
import { BoltIcon, ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { CopyButton } from "@/components/ui/copy-button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/text-field";
import { invalidateResource } from "@/lib/api/invalidate";
import { createWebhook, updateWebhook } from "@/lib/api/operations-api";
import { useAllRows } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { createWebhookSchema, type WebhookValues } from "@/lib/validations/operations";

/** `*` subscribes to every event. */
export const ALL_EVENTS = "*";

/** Event types grouped by resource ("invoice.posted" → "invoice"); `*` toggles everything. */
function EventPicker({
  value,
  onChange,
  error,
}: {
  value: string[];
  onChange: (value: string[]) => void;
  error?: string;
}) {
  const t = useTranslations("webhooks");
  const types = useAllRows("/v1/webhook-event-types");
  const all = value.includes(ALL_EVENTS);
  const groups = useMemo(() => {
    const map = new Map<string, { type: string; description: string }[]>();
    for (const type of types.rows) {
      const group = type.type.split(".")[0];
      map.set(group, [...(map.get(group) ?? []), type]);
    }
    return [...map.entries()];
  }, [types.rows]);

  function toggle(type: string, on: boolean) {
    const base = value.filter((v) => v !== ALL_EVENTS);
    onChange(on ? [...base, type] : base.filter((v) => v !== type));
  }

  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
        {t("events")}
      </legend>
      <div className="rounded-xl bg-zinc-50 p-3 ring-1 ring-zinc-200 ring-inset dark:bg-white/5 dark:ring-white/10">
        <CheckboxField
          checked={all}
          onChange={(on) => onChange(on ? [ALL_EVENTS] : [])}
          label={
            <span className="font-medium text-zinc-900 dark:text-white">{t("allEvents")}</span>
          }
        />
      </div>
      <div
        className={clsx(
          "max-h-64 space-y-4 overflow-y-auto pr-1",
          all && "pointer-events-none opacity-50",
        )}
        aria-disabled={all}
      >
        {types.isPending ? (
          <div
            aria-busy="true"
            className="h-16 animate-pulse rounded-lg bg-zinc-100 dark:bg-white/5"
          />
        ) : (
          groups.map(([group, items]) => (
            <div key={group}>
              <p className="text-xs font-semibold tracking-wide text-zinc-500 uppercase dark:text-zinc-400">
                {group.replaceAll("_", " ")}
              </p>
              <div className="mt-2 space-y-2">
                {items.map((item) => (
                  <CheckboxField
                    key={item.type}
                    checked={all || value.includes(item.type)}
                    onChange={(on) => toggle(item.type, on)}
                    label={
                      <span>
                        <span className="font-mono text-xs text-zinc-900 dark:text-zinc-100">
                          {item.type}
                        </span>
                        <span className="block text-xs text-zinc-500 dark:text-zinc-400">
                          {item.description}
                        </span>
                      </span>
                    }
                  />
                ))}
              </div>
            </div>
          ))
        )}
      </div>
      {error && (
        <p role="alert" className="text-danger-700 dark:text-danger-400 text-sm">
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** Create (no webhook) or edit an endpoint. Mount only while open. */
export function WebhookDialog({
  webhook,
  onClose,
  onCreated,
}: {
  webhook: Webhook | null;
  onClose: () => void;
  onCreated?: (webhook: WebhookWithSecret) => void;
}) {
  const t = useTranslations("webhooks");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const [key, setKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createWebhookSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<WebhookValues>({
    resolver: zodResolver(schema),
    defaultValues: webhook
      ? { url: webhook.url, description: webhook.description ?? "", eventTypes: webhook.eventTypes }
      : { url: "", description: "", eventTypes: [] },
  });

  async function onSubmit(values: WebhookValues) {
    setFormError(null);
    const body = {
      url: values.url,
      description: values.description || null,
      eventTypes: values.eventTypes,
    };
    const result = webhook ? await updateWebhook(webhook.id, body) : await createWebhook(body, key);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          url: "url",
          event_types: "eventTypes",
        }),
      );
      return;
    }
    await invalidateResource(queryClient, "/v1/webhooks");
    if (webhook) {
      toast.success(t("savedToast"));
      onClose();
    } else {
      onCreated?.(result.data as WebhookWithSecret);
    }
  }

  return (
    <Dialog
      open
      onClose={isSubmitting ? () => {} : onClose}
      icon={BoltIcon}
      title={t(webhook ? "editTitle" : "createTitle")}
      description={webhook ? undefined : t("createBody")}
      size="lg"
    >
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
        {formError && <Alert>{formError}</Alert>}
        <TextField
          label={t("url")}
          type="url"
          placeholder="https://example.com/hooks/zerpto"
          hint={t("urlHint")}
          autoFocus
          error={errors.url?.message}
          {...register("url")}
        />
        <TextField
          label={t("descriptionLabel")}
          placeholder={t("descriptionPlaceholder")}
          {...register("description")}
        />
        <Controller
          name="eventTypes"
          control={control}
          render={({ field }) => (
            <EventPicker
              value={field.value}
              onChange={field.onChange}
              error={errors.eventTypes?.message}
            />
          )}
        />
        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            {tc("cancel")}
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isSubmitting ? tc("saving") : webhook ? tc("save") : t("create")}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

/** Shows a signing secret exactly once, with how to verify signatures. */
export function WebhookSecretDialog({
  secret,
  rotated = false,
  onClose,
}: {
  secret: string | null;
  rotated?: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("webhooks");

  return (
    <Dialog
      open={secret !== null}
      // Require the explicit button so the secret isn't dismissed by an accidental click.
      onClose={() => {}}
      icon={ExclamationTriangleIcon}
      tone="danger"
      title={t(rotated ? "rotatedTitle" : "secretTitle")}
      description={t(rotated ? "rotatedBody" : "secretBody")}
      size="lg"
    >
      {secret && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-lg bg-zinc-50 p-3 ring-1 ring-zinc-200 ring-inset dark:bg-black/30 dark:ring-white/10">
            <code className="min-w-0 flex-1 font-mono text-sm break-all text-zinc-900 select-all dark:text-zinc-100">
              {secret}
            </code>
            <CopyButton value={secret} />
          </div>
          <SignatureGuide />
          <DialogActions>
            <Button onClick={onClose}>{t("secretDone")}</Button>
          </DialogActions>
        </div>
      )}
    </Dialog>
  );
}

/** How a receiver verifies the `X-Webhook-Signature` header. */
export function SignatureGuide() {
  const t = useTranslations("webhooks.verify");
  return (
    <div className="rounded-xl bg-zinc-50 p-4 text-sm ring-1 ring-zinc-200 ring-inset dark:bg-white/5 dark:ring-white/10">
      <p className="font-medium text-zinc-900 dark:text-white">{t("title")}</p>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-zinc-600 dark:text-zinc-300">
        <li>{t("step1")}</li>
        <li>{t("step2")}</li>
        <li>{t("step3")}</li>
      </ol>
      <pre className="mt-3 overflow-x-auto rounded-lg bg-zinc-900 p-3 text-xs leading-relaxed text-zinc-100">
        <code>{`X-Webhook-Signature: t=1700000000,v1=<hex>\nv1 = HMAC_SHA256(secret, "<t>." + raw_body)`}</code>
      </pre>
    </div>
  );
}
