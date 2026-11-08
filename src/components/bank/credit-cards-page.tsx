"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArchiveBoxArrowDownIcon,
  ArchiveBoxIcon,
  CreditCardIcon,
  PencilSquareIcon,
  PlusIcon,
  QueueListIcon,
} from "@heroicons/react/24/outline";
import type { CreditCard } from "@zerpto/sdk";
import { useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { TextLink } from "@/components/ui/text-link";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Can } from "@/components/ui/can";
import { Card, EmptyState, PageContainer, PageHeader, QueryError } from "@/components/ui/page";
import { ComboboxField } from "@/components/ui/combobox-field";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { Section } from "@/components/ui/detail";
import { RowMenu } from "@/components/ui/row-menu";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { TextField } from "@/components/ui/text-field";
import { invalidateResource } from "@/lib/api/invalidate";
import { createCreditCard, updateCreditCard } from "@/lib/api/operations-api";
import { useCursorList } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { accountLabel, accountOptions, dec, useAccounts } from "@/lib/finance";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { useFormatMoney } from "@/lib/format";
import { type CreditCardValues, createCreditCardSchema } from "@/lib/validations/operations";

/** /v1/credit-cards: cards expenses are charged to, each linked to a liability ledger account. */
export function CreditCardsPage() {
  const t = useTranslations("creditCards");
  const tc = useTranslations("common");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const formatMoney = useFormatMoney();
  const { byId: ledger } = useAccounts();
  const [status, setStatus] = useState<"active" | "archived">("active");
  const [editing, setEditing] = useState<CreditCard | "new" | null>(null);
  const list = useCursorList("/v1/credit-cards", { limit: 50, filters: { status } });

  async function setArchived(card: CreditCard, archived: boolean) {
    const result = await updateCreditCard(card.id, { status: archived ? "archived" : "active" });
    if (!result.ok) {
      toast.error(errorMessage(result));
      return;
    }
    await invalidateResource(queryClient, "/v1/credit-cards");
    toast.success(t(archived ? "archivedToast" : "restoredToast", { name: card.name }));
  }

  const createButton = (
    <Can>
      <Button onClick={() => setEditing("new")}>
        <PlusIcon aria-hidden="true" className="size-5" />
        {t("create")}
      </Button>
    </Can>
  );

  return (
    <PageContainer>
      <PageHeader title={t("title")} description={t("description")} actions={createButton} />

      <Section.Wrapper>
        <Section>
          <Section.Content className="flex justify-end">
            <SegmentedControl
              label={tc("status")}
              value={status}
              onChange={setStatus}
              options={[
                { value: "active", label: t("active") },
                { value: "archived", label: t("archived") },
              ]}
            />
          </Section.Content>
        </Section>

        {list.isPending ? (
          <Section>
            <Section.Content>
              <div
                aria-busy="true"
                className="grid animate-pulse gap-3 sm:grid-cols-2 xl:grid-cols-3"
              >
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-52 rounded-2xl bg-zinc-100 dark:bg-white/5" />
                ))}
              </div>
            </Section.Content>
          </Section>
        ) : list.isError ? (
          <Section>
            <QueryError error={list.error} onRetry={() => list.refetch()} />
          </Section>
        ) : list.rows.length === 0 ? (
          <Section>
            <EmptyState
              icon={CreditCardIcon}
              title={t(status === "active" ? "empty" : "emptyArchived")}
              description={status === "active" ? t("emptyBody") : undefined}
              action={status === "active" ? createButton : undefined}
            />
          </Section>
        ) : (
          <Section>
            <Section.Content className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {list.rows.map((card) => {
                const gl = ledger.get(card.glAccountId);
                const owed = dec(card.balance);
                const limit = card.creditLimit ? dec(card.creditLimit) : null;
                const usedPercent =
                  limit && limit.gt(0)
                    ? Math.min(100, Math.max(0, owed.div(limit).times(100).round().toNumber()))
                    : null;
                return (
                  <Card key={card.id} className="flex flex-col p-6 shadow-xs">
                    <div className="flex items-start justify-between gap-3">
                      <span className="bg-brand-50 text-brand-600 ring-brand-100 dark:bg-brand-500/10 dark:text-brand-400 dark:ring-brand-500/20 grid size-10 place-items-center rounded-xl ring-1">
                        <CreditCardIcon aria-hidden="true" className="size-5" />
                      </span>
                      <RowMenu
                        items={[
                          {
                            label: tc("edit"),
                            icon: PencilSquareIcon,
                            onClick: () => setEditing(card),
                          },
                          {
                            label: tc("archive"),
                            icon: ArchiveBoxIcon,
                            tone: "danger",
                            hidden: card.status === "archived",
                            onClick: () => setArchived(card, true),
                          },
                          {
                            label: t("restore"),
                            icon: ArchiveBoxArrowDownIcon,
                            hidden: card.status === "active",
                            onClick: () => setArchived(card, false),
                          },
                        ]}
                      />
                    </div>
                    <p className="mt-4 font-semibold text-zinc-900 dark:text-white">{card.name}</p>
                    <p className="text-sm text-zinc-600 dark:text-zinc-400">
                      {card.bankName} · {card.cardNumber}
                    </p>

                    <div className="mt-4">
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("owed")}</p>
                      <p className="mt-0.5 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums dark:text-white">
                        {formatMoney(card.balance, card.currency)}
                      </p>
                    </div>

                    {limit && usedPercent !== null ? (
                      <div className="mt-3">
                        <div
                          role="progressbar"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={usedPercent}
                          aria-label={t("used", { percent: usedPercent })}
                          className="h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-white/10"
                        >
                          <div
                            className={clsx(
                              "h-full rounded-full",
                              usedPercent >= 90 ? "bg-danger-500" : "bg-brand-600",
                            )}
                            style={{ width: `${usedPercent}%` }}
                          />
                        </div>
                        <p className="mt-1.5 text-xs text-zinc-500 tabular-nums dark:text-zinc-400">
                          {t("used", { percent: usedPercent })}
                        </p>
                      </div>
                    ) : null}

                    <dl className="mt-4 flex-1 space-y-1 text-xs text-zinc-500 dark:text-zinc-400">
                      <div className="flex justify-between gap-3">
                        <dt>{t("limit")}</dt>
                        <dd className="text-zinc-700 tabular-nums dark:text-zinc-300">
                          {limit ? formatMoney(limit.toFixed(2), card.currency) : t("noLimit")}
                        </dd>
                      </div>
                      {limit && (
                        <div className="flex justify-between gap-3">
                          <dt>{t("available")}</dt>
                          <dd
                            className={clsx(
                              "tabular-nums",
                              limit.minus(owed).isNegative()
                                ? "text-danger-700 dark:text-danger-400"
                                : "text-zinc-700 dark:text-zinc-300",
                            )}
                          >
                            {formatMoney(limit.minus(owed).toFixed(2), card.currency)}
                          </dd>
                        </div>
                      )}
                      <div className="flex justify-between gap-3">
                        <dt>{t("ledgerAccount")}</dt>
                        <dd className="truncate text-right text-zinc-700 dark:text-zinc-300">
                          {gl ? accountLabel(gl) : "…"}
                        </dd>
                      </div>
                      <div className="flex justify-between gap-3">
                        <dt>{t("currency")}</dt>
                        <dd className="text-zinc-700 dark:text-zinc-300">{card.currency}</dd>
                      </div>
                    </dl>

                    <div className="mt-5 flex items-center justify-end gap-3 border-t border-zinc-200 pt-4 dark:border-white/10">
                      <TextLink
                        href={`/accounting/journal?account=${encodeURIComponent(card.glAccountId)}`}
                        className="inline-flex items-center gap-1.5 text-sm font-medium"
                      >
                        <QueueListIcon aria-hidden="true" className="size-4" />
                        {t("viewJournal")}
                      </TextLink>
                    </div>
                  </Card>
                );
              })}
            </Section.Content>
          </Section>
        )}
      </Section.Wrapper>

      {editing && (
        <CreditCardDialog
          card={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </PageContainer>
  );
}

function CreditCardDialog({ card, onClose }: { card: CreditCard | null; onClose: () => void }) {
  const t = useTranslations("creditCards");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const { accounts } = useAccounts();
  const [key, setKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const editing = card !== null;
  const schema = useMemo(() => createCreditCardSchema(tv, { editing }), [tv, editing]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<CreditCardValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: card?.name ?? "",
      bankName: card?.bankName ?? "",
      cardNumber: "",
      creditLimit: card?.creditLimit ? new Decimal(card.creditLimit).toFixed(2) : "",
      glAccountId: card?.glAccountId ?? "",
    },
  });
  const glOptions = useMemo(() => accountOptions(accounts, { types: ["liability"] }), [accounts]);

  async function onSubmit(values: CreditCardValues) {
    setFormError(null);
    const limit = values.creditLimit ? values.creditLimit.replace(",", ".") : null;
    const result = card
      ? await updateCreditCard(card.id, {
          // Only what changed; the masked card number is never sent back unless retyped.
          ...(dirtyFields.name && { name: values.name }),
          ...(dirtyFields.bankName && { bankName: values.bankName }),
          ...(values.cardNumber && { cardNumber: values.cardNumber }),
          ...(dirtyFields.creditLimit && { creditLimit: limit }),
        })
      : await createCreditCard(
          {
            name: values.name,
            bankName: values.bankName,
            cardNumber: values.cardNumber,
            creditLimit: limit,
            glAccountId: values.glAccountId,
          },
          key,
        );
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          name: "name",
          bank_name: "bankName",
          card_number: "cardNumber",
          credit_limit: "creditLimit",
          gl_account_id: "glAccountId",
        }),
      );
      return;
    }
    await invalidateResource(queryClient, "/v1/credit-cards");
    toast.success(t(card ? "savedToast" : "createdToast", { name: result.data.name }));
    onClose();
  }

  return (
    <Dialog
      open
      onClose={isSubmitting ? () => {} : onClose}
      icon={CreditCardIcon}
      title={t(card ? "editTitle" : "createTitle")}
      description={card ? undefined : t("createBody")}
    >
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
        {formError && <Alert>{formError}</Alert>}
        <TextField
          label={t("name")}
          hint={t("nameHint")}
          autoFocus
          error={errors.name?.message}
          {...register("name")}
        />
        <div className="grid gap-3.5 sm:grid-cols-2">
          <TextField
            label={t("bankName")}
            error={errors.bankName?.message}
            {...register("bankName")}
          />
          <TextField
            label={t("cardNumber")}
            hint={card ? t("cardNumberEditHint") : t("cardNumberHint")}
            placeholder={card?.cardNumber}
            inputMode="numeric"
            error={errors.cardNumber?.message}
            {...register("cardNumber")}
          />
        </div>
        <TextField
          label={t("limit")}
          hint={t("creditLimitHint")}
          inputMode="decimal"
          error={errors.creditLimit?.message}
          {...register("creditLimit")}
        />
        <Controller
          name="glAccountId"
          control={control}
          render={({ field }) => (
            <ComboboxField
              label={t("ledgerAccount")}
              hint={card ? t("ledgerLocked") : t("ledgerHint")}
              value={field.value}
              onChange={field.onChange}
              options={glOptions}
              disabled={card !== null}
              emptyText={tc("noResults")}
              error={errors.glAccountId?.message}
            />
          )}
        />
        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            {tc("cancel")}
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isSubmitting ? tc("saving") : tc("save")}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
