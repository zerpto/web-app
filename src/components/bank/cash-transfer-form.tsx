"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/detail";
import { PageContainer, PageFooter, PageHeader } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { createCashTransfer } from "@/lib/api/operations-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useCrumbs } from "@/lib/breadcrumbs";
import { cashAccountLabel, useCashAccounts } from "@/lib/cash";
import { today, toDate } from "@/lib/format";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { createCashTransferSchema, type CashTransferValues } from "@/lib/validations/operations";

/** New cash transfer: posts straight away, no draft state. */
export function CashTransferForm() {
  const t = useTranslations("cashTransfers");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const c = useCrumbs();
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { accounts: cashAccounts, byId } = useCashAccounts();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createCashTransferSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CashTransferValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fromCashAccountId: "",
      toCashAccountId: "",
      amount: "",
      currency: "",
      transferDate: today(),
      reference: "",
      notes: "",
    },
  });
  const fromId = useWatch({ control, name: "fromCashAccountId" });
  const currency = useWatch({ control, name: "currency" });

  const accountOptions = cashAccounts
    .filter((account) => account.status === "active")
    .map((account) => ({ value: account.id, label: cashAccountLabel(account) }));

  function pickFrom(id: string) {
    setValue("fromCashAccountId", id, { shouldValidate: true });
    const account = byId.get(id);
    if (account) setValue("currency", account.currency, { shouldValidate: true });
  }

  async function onSubmit(values: CashTransferValues) {
    setFormError(null);
    const result = await createCashTransfer(
      {
        fromCashAccountId: values.fromCashAccountId,
        toCashAccountId: values.toCashAccountId,
        amount: values.amount,
        currency: values.currency,
        transferDate: toDate(values.transferDate),
        reference: values.reference || null,
        notes: values.notes || null,
      },
      idempotencyKey,
    );
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          from_cash_account_id: "fromCashAccountId",
          to_cash_account_id: "toCashAccountId",
          amount: "amount",
          currency: "currency",
          transfer_date: "transferDate",
        }),
      );
      return;
    }
    await invalidateResource(
      queryClient,
      "/v1/cash/transfers",
      "/v1/cash/accounts",
      "/v1/gl/journal-entries",
      "/v1/reports",
    );
    toast.success(t("createdToast"));
    router.push(`/accounting/transfers/${encodeURIComponent(result.data.id)}`);
  }

  return (
    <PageContainer>
      <form noValidate onSubmit={handleSubmit(onSubmit)}>
        <PageHeader
          title={t("newTitle")}
          description={t("newDescription")}
          crumbs={[...c.nav("/accounting/transfers"), { label: tc("new") }]}
        />
        {formError && <Alert>{formError}</Alert>}

        <Section.Wrapper>
          <Section>
            <Section.Content className="grid gap-3 sm:grid-cols-2">
              <Controller
                name="fromCashAccountId"
                control={control}
                render={({ field }) => (
                  <SelectField
                    label={t("from")}
                    value={field.value}
                    onChange={pickFrom}
                    options={accountOptions}
                    error={errors.fromCashAccountId?.message}
                  />
                )}
              />
              <Controller
                name="toCashAccountId"
                control={control}
                render={({ field }) => (
                  <SelectField
                    label={t("to")}
                    value={field.value}
                    onChange={field.onChange}
                    options={accountOptions.filter((o) => o.value !== fromId)}
                    error={errors.toCashAccountId?.message}
                  />
                )}
              />
              <TextField
                label={t("amount")}
                hint={currency ? t("currency") + `: ${currency}` : undefined}
                inputMode="decimal"
                align="right"
                error={errors.amount?.message}
                {...register("amount")}
              />
              <TextField
                label={t("date")}
                type="date"
                error={errors.transferDate?.message}
                {...register("transferDate")}
              />
              <TextField
                label={t("referenceLabel")}
                placeholder={t("referencePlaceholder")}
                {...register("reference")}
              />
            </Section.Content>
          </Section>

          <Section>
            <Section.Content>
              <TextAreaField
                label={t("notes")}
                placeholder={t("notesPlaceholder")}
                {...register("notes")}
              />
            </Section.Content>
          </Section>
        </Section.Wrapper>

        <PageFooter>
          <Button
            variant="secondary"
            onClick={() => router.push("/accounting/transfers")}
            disabled={isSubmitting}
          >
            {tc("cancel")}
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isSubmitting ? t("submitting") : t("submit")}
          </Button>
        </PageFooter>
      </form>
    </PageContainer>
  );
}
