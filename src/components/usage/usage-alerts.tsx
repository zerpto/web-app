"use client";

import type { UsageAlertSettings } from "@zerpto/sdk";
import { XMarkIcon } from "@heroicons/react/16/solid";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, QueryError } from "@/components/ui/page";
import { SwitchField } from "@/components/ui/switch-field";
import { TextField } from "@/components/ui/text-field";
import { updateUsageAlerts } from "@/lib/api/billing-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useUsageAlerts } from "@/lib/usage";

type Settings = UsageAlertSettings;

const sameList = <T,>(a: T[], b: T[]) =>
  a.length === b.length && a.every((value, index) => value === b[index]);

/** Email warnings when usage crosses a share of the quota. */
export function UsageAlerts() {
  const query = useUsageAlerts();
  const t = useTranslations("usageAlerts");

  if (query.isPending) {
    return (
      <div
        aria-busy="true"
        className="h-80 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (query.isError) {
    return (
      <Card>
        <QueryError error={query.error} onRetry={() => query.refetch()} />
      </Card>
    );
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-zinc-600 dark:text-zinc-400">{t("intro")}</p>
      <AlertsForm settings={query.data} />
    </div>
  );
}

function AlertsForm({ settings }: { settings: Settings }) {
  const t = useTranslations("usageAlerts");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const [enabled, setEnabled] = useState(settings.enabled);
  const [thresholds, setThresholds] = useState(
    [...settings.thresholdsPercent].sort((a, b) => a - b),
  );
  const [recipients, setRecipients] = useState(settings.recipients);
  const [thresholdDraft, setThresholdDraft] = useState("");
  const [recipientDraft, setRecipientDraft] = useState("");
  const [thresholdError, setThresholdError] = useState<string>();
  const [recipientError, setRecipientError] = useState<string>();
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const original = [...settings.thresholdsPercent].sort((a, b) => a - b);
  const dirty =
    enabled !== settings.enabled ||
    !sameList(thresholds, original) ||
    !sameList(recipients, settings.recipients);
  const incomplete = enabled && (thresholds.length === 0 || recipients.length === 0);

  function addThreshold() {
    const value = Number(thresholdDraft);
    if (!Number.isInteger(value) || value < 1 || value > 200)
      return setThresholdError(t("thresholdInvalid"));
    if (thresholds.includes(value)) return setThresholdError(t("thresholdDuplicate"));
    setThresholds([...thresholds, value].sort((a, b) => a - b));
    setThresholdDraft("");
    setThresholdError(undefined);
  }

  function addRecipient() {
    const value = recipientDraft.trim().toLowerCase();
    if (!z.email().safeParse(value).success) return setRecipientError(t("recipientInvalid"));
    if (recipients.includes(value)) return setRecipientError(t("recipientDuplicate"));
    setRecipients([...recipients, value]);
    setRecipientDraft("");
    setRecipientError(undefined);
  }

  async function save() {
    setSaving(true);
    setFormError(null);
    const result = await updateUsageAlerts({ enabled, thresholdsPercent: thresholds, recipients });
    setSaving(false);
    if (!result.ok) {
      setFormError(errorMessage(result));
      return;
    }
    await invalidateResource(queryClient, "/v1/billing/usage-alerts");
    toast.success(t("saved"));
  }

  return (
    <Card className="space-y-6 p-6">
      {formError && <Alert>{formError}</Alert>}
      <SwitchField
        label={t("enabled")}
        description={t("enabledBody")}
        checked={enabled}
        onChange={setEnabled}
      />

      <div className="space-y-3">
        <div>
          <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            {t("thresholds")}
          </h3>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">{t("thresholdsBody")}</p>
        </div>
        <Chips
          items={thresholds.map((value) => ({ key: String(value), label: `${value}%` }))}
          onRemove={(key) => setThresholds(thresholds.filter((value) => String(value) !== key))}
          removeLabel={(label) => t("remove", { name: label })}
          empty={t("noThresholds")}
        />
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            addThreshold();
          }}
          className="flex items-start gap-3"
        >
          <div className="w-40">
            <TextField
              label={t("addThreshold")}
              inputMode="numeric"
              placeholder="80"
              value={thresholdDraft}
              onChange={(e) => setThresholdDraft(e.target.value)}
              error={thresholdError}
            />
          </div>
          <Button variant="secondary" type="submit" className="mt-[1.65rem]">
            {tc("add")}
          </Button>
        </form>
      </div>

      <div className="space-y-3">
        <div>
          <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            {t("recipients")}
          </h3>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">{t("recipientsBody")}</p>
        </div>
        <Chips
          items={recipients.map((value) => ({ key: value, label: value }))}
          onRemove={(key) => setRecipients(recipients.filter((value) => value !== key))}
          removeLabel={(label) => t("remove", { name: label })}
          empty={t("noRecipients")}
        />
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            addRecipient();
          }}
          className="flex items-start gap-3"
        >
          <div className="w-full max-w-sm">
            <TextField
              label={t("addRecipient")}
              type="email"
              autoComplete="off"
              placeholder="billing@example.com"
              value={recipientDraft}
              onChange={(e) => setRecipientDraft(e.target.value)}
              error={recipientError}
            />
          </div>
          <Button variant="secondary" type="submit" className="mt-[1.65rem]">
            {tc("add")}
          </Button>
        </form>
      </div>

      {incomplete && <Alert tone="info">{t("incomplete")}</Alert>}

      <div className="flex justify-end gap-3 border-t border-zinc-200 pt-5 dark:border-white/10">
        <Button
          variant="secondary"
          disabled={!dirty || saving}
          onClick={() => {
            setEnabled(settings.enabled);
            setThresholds(original);
            setRecipients(settings.recipients);
          }}
        >
          {tc("cancel")}
        </Button>
        <Button onClick={save} loading={saving} disabled={!dirty}>
          {saving ? tc("saving") : tc("save")}
        </Button>
      </div>
    </Card>
  );
}

function Chips({
  items,
  onRemove,
  removeLabel,
  empty,
}: {
  items: { key: string; label: string }[];
  onRemove: (key: string) => void;
  removeLabel: (label: string) => string;
  empty: string;
}) {
  if (items.length === 0)
    return <p className="text-sm text-zinc-500 italic dark:text-zinc-400">{empty}</p>;
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((item) => (
        <li
          key={item.key}
          className="inline-flex items-center gap-1 rounded-full bg-zinc-100 py-1 pr-1.5 pl-3 text-sm text-zinc-800 ring-1 ring-zinc-200 ring-inset dark:bg-white/10 dark:text-zinc-200 dark:ring-white/10"
        >
          {item.label}
          <button
            type="button"
            onClick={() => onRemove(item.key)}
            aria-label={removeLabel(item.label)}
            className="focus-visible:outline-brand-600 grid size-5 place-items-center rounded-full text-zinc-500 hover:bg-zinc-200 hover:text-zinc-900 focus-visible:outline-2 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <XMarkIcon aria-hidden="true" className="size-3.5" />
          </button>
        </li>
      ))}
    </ul>
  );
}
