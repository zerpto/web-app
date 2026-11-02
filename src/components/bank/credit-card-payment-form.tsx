"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import type { CreditCardPayment } from "@zerpto/sdk";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { TextLink } from "@/components/ui/text-link";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DetailMeta, Section } from "@/components/ui/detail";
import { PageContainer, PageFooter, PageHeader, QueryError } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { invalidateResource } from "@/lib/api/invalidate";
import { createCreditCardPayment, updateCreditCardPayment } from "@/lib/api/operations-api";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useCrumbs } from "@/lib/breadcrumbs";
import {
  cashAccountLabel,
  useCashAccounts,
  useCreditCardPayment,
  useCreditCards,
} from "@/lib/cash";
import { dec } from "@/lib/finance";
import { dayKey, today, toDate, useFormatDay, useFormatMoney } from "@/lib/format";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import {
  createCreditCardPaymentSchema,
  type CreditCardPaymentValues,
} from "@/lib/validations/operations";

/**
 * New or edited credit card payment. Saving records a draft; nothing posts to the GL until the
 * draft is posted from its page.
 */
export function CreditCardPaymentForm({ paymentId }: { paymentId?: string }) {
  const t = useTranslations("creditCardPayments");
  const existing = useCreditCardPayment(paymentId);

  if (paymentId) {
    if (existing.isPending) {
      return (
        <div
          aria-busy="true"
          className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
        />
      );
    }
    if (existing.isError) {
      return (
        <PageContainer>
          <Section>
            <QueryError error={existing.error} onRetry={() => existing.refetch()} />
          </Section>
        </PageContainer>
      );
    }
    if (existing.data.status !== "draft") {
      return (
        <PageContainer>
          <div className="space-y-6">
            <Alert tone="info">{t("onlyDrafts")}</Alert>
            <TextLink
              href={`/accounting/credit-card-payments/${encodeURIComponent(paymentId)}`}
              variant="secondary"
            >
              {t("openPayment")}
            </TextLink>
          </div>
        </PageContainer>
      );
    }
  }

  return <CreditCardPaymentFormBody payment={existing.data} />;
}

function CreditCardPaymentFormBody({ payment }: { payment?: CreditCardPayment }) {
  const t = useTranslations("creditCardPayments");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const c = useCrumbs();
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const formatDay = useFormatDay();
  const formatMoney = useFormatMoney();
  const paymentId = payment?.id;
  const { cards, byId: cardsById } = useCreditCards();
  const { accounts: cashAccounts, byId: cashById } = useCashAccounts();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createCreditCardPaymentSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreditCardPaymentValues>({
    resolver: zodResolver(schema),
    defaultValues: payment
      ? {
          creditCardId: payment.creditCardId,
          cashAccountId: payment.cashAccountId,
          amount: payment.amount,
          currency: payment.currency,
          paymentDate: dayKey(payment.paymentDate),
          reference: payment.reference ?? "",
          notes: payment.notes ?? "",
        }
      : {
          creditCardId: "",
          cashAccountId: "",
          amount: "",
          currency: "",
          paymentDate: today(),
          reference: "",
          notes: "",
        },
  });
  const cardId = useWatch({ control, name: "creditCardId" });
  const currency = useWatch({ control, name: "currency" });
  const amount = useWatch({ control, name: "amount" });
  const card = cardsById.get(cardId);
  const paying = /^\d+([.,]\d+)?$/.test(amount) ? dec(amount) : new Decimal(0);

  const cardOptions = cards
    .filter((item) => item.status === "active" || item.id === payment?.creditCardId)
    .map((item) => ({ value: item.id, label: `${item.name} (${item.cardNumber})` }));
  const cashOptions = cashAccounts
    .filter((account) => account.status === "active" || account.id === payment?.cashAccountId)
    .map((account) => ({ value: account.id, label: cashAccountLabel(account) }));

  function pickCashAccount(id: string) {
    setValue("cashAccountId", id, { shouldValidate: true });
    const account = cashById.get(id);
    if (account) setValue("currency", account.currency, { shouldValidate: true });
  }

  async function onSubmit(values: CreditCardPaymentValues) {
    setFormError(null);
    const body = {
      creditCardId: values.creditCardId,
      cashAccountId: values.cashAccountId,
      amount: values.amount.replace(",", "."),
      currency: values.currency,
      paymentDate: toDate(values.paymentDate),
      reference: values.reference || null,
      notes: values.notes || null,
    };
    const result = paymentId
      ? await updateCreditCardPayment(paymentId, body)
      : await createCreditCardPayment(body, idempotencyKey);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          credit_card_id: "creditCardId",
          cash_account_id: "cashAccountId",
          amount: "amount",
          currency: "currency",
          payment_date: "paymentDate",
          reference: "reference",
          notes: "notes",
        }),
      );
      return;
    }
    await invalidateResource(queryClient, "/v1/credit-cards/payments");
    toast.success(t(paymentId ? "draftUpdated" : "draftCreated"));
    router.push(`/accounting/credit-card-payments/${encodeURIComponent(result.data.id)}`);
  }

  return (
    <PageContainer>
      <form noValidate onSubmit={handleSubmit(onSubmit)}>
        <PageHeader
          title={payment ? t("editTitle") : t("newTitle")}
          description={t("newDescription")}
          crumbs={
            payment
              ? [
                  ...c.nav("/accounting/credit-card-payments"),
                  {
                    label: formatDay(payment.paymentDate),
                    href: `/accounting/credit-card-payments/${encodeURIComponent(payment.id)}`,
                  },
                  { label: tc("edit") },
                ]
              : [...c.nav("/accounting/credit-card-payments"), { label: tc("new") }]
          }
        />
        {formError && <Alert>{formError}</Alert>}

        <Section.Wrapper>
          <Section title={t("paymentSection")}>
            <Section.Content className="grid gap-3 pt-0 sm:grid-cols-2">
              <Controller
                name="creditCardId"
                control={control}
                render={({ field }) => (
                  <SelectField
                    label={t("card")}
                    value={field.value}
                    onChange={field.onChange}
                    options={cardOptions}
                    error={errors.creditCardId?.message}
                  />
                )}
              />
              <Controller
                name="cashAccountId"
                control={control}
                render={({ field }) => (
                  <SelectField
                    label={t("cashAccount")}
                    value={field.value}
                    onChange={pickCashAccount}
                    options={cashOptions}
                    error={errors.cashAccountId?.message}
                  />
                )}
              />
              <TextField
                label={t("amount")}
                hint={currency || undefined}
                inputMode="decimal"
                align="right"
                error={errors.amount?.message}
                {...register("amount")}
              />
              <TextField
                label={t("date")}
                type="date"
                error={errors.paymentDate?.message}
                {...register("paymentDate")}
              />
            </Section.Content>
          </Section>

          <Section title={t("referenceSection")}>
            <Section.Content className="grid gap-3 pt-0">
              <TextField
                label={t("reference")}
                placeholder={t("referencePlaceholder")}
                {...register("reference")}
              />
              <TextAreaField
                label={t("notes")}
                placeholder={t("notesPlaceholder")}
                {...register("notes")}
              />
            </Section.Content>
          </Section>

          {card && currency && (
            <Section title={t("summarySection")}>
              <Section.Content className="grid grid-cols-2 gap-x-6 gap-y-3 pt-0 sm:grid-cols-4">
                <DetailMeta label={t("owedNow")}>
                  {formatMoney(card.balance, card.currency)}
                </DetailMeta>
                <DetailMeta label={t("paying")}>
                  {formatMoney(paying.toFixed(2), currency)}
                </DetailMeta>
                <DetailMeta label={t("owedAfter")}>
                  {formatMoney(dec(card.balance).minus(paying).toFixed(2), card.currency)}
                </DetailMeta>
              </Section.Content>
            </Section>
          )}
        </Section.Wrapper>

        <PageFooter>
          <Button
            variant="secondary"
            onClick={() =>
              router.push(
                paymentId
                  ? `/accounting/credit-card-payments/${encodeURIComponent(paymentId)}`
                  : "/accounting/credit-card-payments",
              )
            }
            disabled={isSubmitting}
          >
            {tc("cancel")}
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isSubmitting ? t("saving") : t("saveDraft")}
          </Button>
        </PageFooter>
      </form>
    </PageContainer>
  );
}
