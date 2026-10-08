"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { EllipsisHorizontalIcon } from "@heroicons/react/20/solid";
import {
  ArrowPathIcon,
  ExclamationTriangleIcon,
  KeyIcon,
  NoSymbolIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { CopyButton } from "@/components/ui/copy-button";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Card, EmptyState, PageHeader, QueryError, TableSkeleton } from "@/components/ui/page";
import { RadioCards } from "@/components/ui/radio-cards";
import { TextField } from "@/components/ui/text-field";
import { createApiKey, revokeApiKey, rotateApiKey } from "@/lib/api/platform-api";
import { $api } from "@/lib/api/query";
import { useCursorList } from "@/lib/api/use-cursor-list";
import type { components } from "@/lib/api/schema";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { applyActionError } from "@/lib/forms";
import { createApiKeySchema, type ApiKeyValues } from "@/lib/validations/platform";

type ApiKey = components["schemas"]["ApiKey"];
type ApiKeyWithSecret = components["schemas"]["ApiKeyWithSecret"];

const PAGE_SIZE = 25;
const KEYS_KEY = ["get", "/v1/api-keys"];

/** /v1/api-keys (list, create, rotate, revoke) and /v1/usage. */
export function ApiKeysSettings() {
  const t = useTranslations("apiKeys");
  const tc = useTranslations("common");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const keys = useCursorList("/v1/api-keys", { limit: PAGE_SIZE });

  const [creating, setCreating] = useState(false);
  const [rotating, setRotating] = useState<ApiKey | null>(null);
  const [revoking, setRevoking] = useState<ApiKey | null>(null);
  const [revealed, setRevealed] = useState<ApiKeyWithSecret | null>(null);
  const rows = keys.data?.pages.flatMap((page) => page.data) ?? [];

  return (
    <div className="space-y-8">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button onClick={() => setCreating(true)}>
            <PlusIcon aria-hidden="true" className="size-5" />
            {t("create")}
          </Button>
        }
      />

      <UsageCard />

      <Card className="overflow-hidden">
        {keys.isPending ? (
          <TableSkeleton rows={3} />
        ) : keys.isError ? (
          <QueryError error={keys.error} onRetry={() => keys.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={KeyIcon}
            title={t("empty")}
            description={t("emptyBody")}
            action={
              <Button onClick={() => setCreating(true)}>
                <PlusIcon aria-hidden="true" className="size-5" />
                {t("create")}
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-zinc-200 text-sm dark:divide-white/10">
              <thead className="bg-zinc-50 text-left text-xs font-medium text-zinc-500 dark:bg-white/5 dark:text-zinc-400">
                <tr>
                  <th scope="col" className="px-6 py-3">{t("name")}</th>
                  <th scope="col" className="px-6 py-3">{t("key")}</th>
                  <th scope="col" className="hidden px-6 py-3 md:table-cell">{t("created")}</th>
                  <th scope="col" className="hidden px-6 py-3 sm:table-cell">{t("lastUsed")}</th>
                  <th scope="col" className="px-6 py-3">
                    <span className="sr-only">{tc("actions")}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
                {rows.map((key) => {
                  const revoked = Boolean(key.revoked_at);
                  return (
                    <tr key={key.id} className={clsx(revoked && "opacity-60")}>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-zinc-900 dark:text-white">{key.name}</span>
                          <Badge tone={key.mode === "live" ? "brand" : "neutral"}>
                            {t(key.mode)}
                          </Badge>
                          {revoked && <Badge tone="warning">{t("revoked")}</Badge>}
                        </div>
                      </td>
                      <td className="px-6 py-4 font-mono text-xs text-zinc-600 dark:text-zinc-400">
                        {key.prefix}
                        {"•".repeat(8)}
                        {key.last4}
                      </td>
                      <td className="hidden px-6 py-4 text-zinc-500 md:table-cell dark:text-zinc-400">
                        {format.dateTime(new Date(key.created_at), { dateStyle: "medium" })}
                      </td>
                      <td className="hidden px-6 py-4 text-zinc-500 sm:table-cell dark:text-zinc-400">
                        {key.last_used_at
                          ? format.relativeTime(new Date(key.last_used_at), now)
                          : tc("never")}
                      </td>
                      <td className="px-6 py-4 text-right">
                        {!revoked && (
                          <KeyActions
                            label={tc("actions")}
                            onRotate={() => setRotating(key)}
                            onRevoke={() => setRevoking(key)}
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {keys.hasNextPage && (
          <div className="border-t border-zinc-200 px-6 py-3 text-center dark:border-white/10">
            <Button
              variant="ghost"
              size="sm"
              loading={keys.isFetchingNextPage}
              onClick={() => keys.fetchNextPage()}
            >
              {tc("loadMore")}
            </Button>
          </div>
        )}
      </Card>

      <CreateKeyDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(key) => {
          setCreating(false);
          setRevealed(key);
        }}
      />
      <RotateDialog apiKey={rotating} onClose={() => setRotating(null)} onRotated={setRevealed} />
      <RevokeDialog apiKey={revoking} onClose={() => setRevoking(null)} />
      <SecretDialog apiKey={revealed} onClose={() => setRevealed(null)} />
    </div>
  );
}

/** Hidden when `/v1/usage` isn't available for user tokens (it's meant for API keys). */
function UsageCard() {
  const t = useTranslations("apiKeys");
  const format = useFormatter();
  const now = useNow({ updateInterval: 10_000 });
  const { data } = $api.useQuery("get", "/v1/usage", {}, { retry: false });
  if (!data) return null;

  const { limit, remaining, reset_at } = data.rate_limit;
  const used = limit && remaining !== undefined ? 1 - remaining / limit : 0;

  return (
    <Card className="grid gap-6 p-6 sm:grid-cols-3">
      <div>
        <p className="text-sm font-semibold text-zinc-900 dark:text-white">{t("usageTitle")}</p>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          {t("usagePeriod", {
            start: format.dateTime(new Date(data.period_start), { dateStyle: "medium" }),
            end: format.dateTime(new Date(data.period_end), { dateStyle: "medium" }),
          })}
        </p>
      </div>
      <div>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("usageRequests")}</p>
        <p className="mt-1 text-2xl font-semibold tabular-nums">{format.number(data.request_count)}</p>
      </div>
      {limit !== undefined && remaining !== undefined && (
        <div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("usageRemaining")}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {format.number(remaining)}
            <span className="text-sm font-normal text-zinc-500"> / {format.number(limit)}</span>
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10">
            <div
              className={clsx("h-full rounded-full", used > 0.9 ? "bg-danger-500" : "bg-accent-500")}
              style={{ width: `${Math.round(used * 100)}%` }}
            />
          </div>
          {reset_at && (
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {t("usageResets", { time: format.relativeTime(new Date(reset_at), now) })}
            </p>
          )}
        </div>
      )}
    </Card>
  );
}

function KeyActions({
  label,
  onRotate,
  onRevoke,
}: {
  label: string;
  onRotate: () => void;
  onRevoke: () => void;
}) {
  const t = useTranslations("apiKeys");

  return (
    <Menu>
      <MenuButton
        aria-label={label}
        className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 focus:outline-none data-focus:outline-2 data-focus:outline-brand-600 dark:hover:bg-white/10 dark:hover:text-zinc-200"
      >
        <EllipsisHorizontalIcon aria-hidden="true" className="size-5" />
      </MenuButton>
      <MenuItems
        anchor="bottom end"
        transition
        className="z-50 w-44 origin-top-right rounded-xl bg-white p-1 shadow-lg ring-1 ring-zinc-900/5 transition duration-100 ease-out [--anchor-gap:4px] focus:outline-none data-closed:scale-95 data-closed:opacity-0 dark:bg-zinc-900 dark:ring-white/10"
      >
        <MenuItem>
          <button
            type="button"
            onClick={onRotate}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-zinc-700 data-focus:bg-zinc-100 dark:text-zinc-300 dark:data-focus:bg-white/5"
          >
            <ArrowPathIcon aria-hidden="true" className="size-4 text-zinc-400" />
            {t("rotate")}
          </button>
        </MenuItem>
        <MenuItem>
          <button
            type="button"
            onClick={onRevoke}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-brand-700 data-focus:bg-brand-50 dark:text-brand-400 dark:data-focus:bg-brand-500/10"
          >
            <NoSymbolIcon aria-hidden="true" className="size-4" />
            {t("revoke")}
          </button>
        </MenuItem>
      </MenuItems>
    </Menu>
  );
}

function CreateKeyDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (key: ApiKeyWithSecret) => void;
}) {
  const t = useTranslations();
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createApiKeySchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: "", mode: "test" as const },
  });

  function close() {
    reset();
    setFormError(null);
    onClose();
  }

  async function onSubmit(values: ApiKeyValues) {
    setFormError(null);
    const result = await createApiKey(values);

    if (!result.ok) {
      setFormError(applyActionError(result, errorMessage(result), setError, { name: "name" }));
      return;
    }

    await queryClient.invalidateQueries({ queryKey: KEYS_KEY });
    reset();
    onCreated(result.data);
  }

  return (
    <Dialog
      open={open}
      onClose={isSubmitting ? () => {} : close}
      icon={KeyIcon}
      title={t("apiKeys.createTitle")}
      description={t("apiKeys.createBody")}
    >
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
        {formError && <Alert>{formError}</Alert>}
        <TextField
          label={t("apiKeys.name")}
          placeholder={t("apiKeys.namePlaceholder")}
          error={errors.name?.message}
          {...register("name")}
        />
        <Controller
          name="mode"
          control={control}
          render={({ field }) => (
            <RadioCards
              label={t("apiKeys.mode")}
              value={field.value}
              onChange={field.onChange}
              options={[
                { value: "test", label: t("apiKeys.test"), description: t("apiKeys.testBody") },
                { value: "live", label: t("apiKeys.live"), description: t("apiKeys.liveBody") },
              ]}
            />
          )}
        />
        <DialogActions>
          <Button variant="secondary" onClick={close} disabled={isSubmitting}>
            {t("common.cancel")}
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isSubmitting ? t("apiKeys.createSubmitting") : t("apiKeys.createSubmit")}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

/** Shows a new secret exactly once. */
function SecretDialog({ apiKey, onClose }: { apiKey: ApiKeyWithSecret | null; onClose: () => void }) {
  const t = useTranslations("apiKeys");

  return (
    <Dialog
      open={apiKey !== null}
      // Require the explicit button so the secret isn't dismissed by an accidental click.
      onClose={() => {}}
      icon={ExclamationTriangleIcon}
      tone="danger"
      title={t("secretTitle")}
      description={t("secretBody")}
    >
      {apiKey && (
        <>
          <div className="flex items-center gap-3 rounded-lg bg-zinc-50 p-3 ring-1 ring-zinc-200 ring-inset dark:bg-black/30 dark:ring-white/10">
            <code className="min-w-0 flex-1 font-mono text-sm break-all text-zinc-900 select-all dark:text-zinc-100">
              {apiKey.secret}
            </code>
            <CopyButton value={apiKey.secret} />
          </div>
          <DialogActions>
            <Button onClick={onClose}>{t("secretDone")}</Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}

function RotateDialog({
  apiKey,
  onClose,
  onRotated,
}: {
  apiKey: ApiKey | null;
  onClose: () => void;
  onRotated: (key: ApiKeyWithSecret) => void;
}) {
  const t = useTranslations("apiKeys");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();

  return (
    <ConfirmDialog
      open={apiKey !== null}
      onClose={onClose}
      title={apiKey ? t("rotateTitle", { name: apiKey.name }) : ""}
      description={t("rotateBody")}
      confirmLabel={t("rotateSubmit")}
      onConfirm={async () => {
        if (!apiKey) return true;
        const result = await rotateApiKey(apiKey.id);
        if (!result.ok) {
          toast.error(errorMessage(result));
          return false;
        }
        await queryClient.invalidateQueries({ queryKey: KEYS_KEY });
        onRotated(result.data);
        return true;
      }}
    />
  );
}

function RevokeDialog({ apiKey, onClose }: { apiKey: ApiKey | null; onClose: () => void }) {
  const t = useTranslations("apiKeys");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();

  return (
    <ConfirmDialog
      open={apiKey !== null}
      onClose={onClose}
      title={apiKey ? t("revokeTitle", { name: apiKey.name }) : ""}
      description={t("revokeBody")}
      confirmLabel={t("revokeSubmit")}
      onConfirm={async () => {
        if (!apiKey) return true;
        const result = await revokeApiKey(apiKey.id);
        if (!result.ok) {
          toast.error(errorMessage(result));
          return false;
        }
        await queryClient.invalidateQueries({ queryKey: KEYS_KEY });
        toast.success(t("revokedToast", { name: apiKey.name }));
        return true;
      }}
    />
  );
}
