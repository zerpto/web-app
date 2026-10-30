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
import { ComboboxField } from "@/components/ui/combobox-field";
import { Section } from "@/components/ui/detail";
import { PageContainer, PageFooter, PageHeader } from "@/components/ui/page";
import { RadioCards } from "@/components/ui/radio-cards";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { NotePane, ReceiptSplit } from "@/components/orders/receipt-parts";
import { createCashTransfer, uploadCashTransferAttachment } from "@/lib/api/operations-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useCrumbs } from "@/lib/breadcrumbs";
import { cashAccountLabel, useCashAccounts } from "@/lib/cash";
import { accountLabel, accountOptions, useAccounts } from "@/lib/finance";
import { today, toDate } from "@/lib/format";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import {
  createCashTransferSchema,
  transferFee,
  type CashTransferValues,
} from "@/lib/validations/operations";
import { TransferFlow } from "./transfer-flow";

/**
 * New cash transfer: posts straight away, no draft state. Laid out like a bill: the transfer proof
 * on the left, the fields beside it, ending with the money flow that updates as the user types.
 */
export function CashTransferForm() {
  const t = useTranslations("cashTransfers");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const c = useCrumbs();
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { accounts: cashAccounts, byId } = useCashAccounts();
  const { accounts: ledger, byId: ledgerById } = useAccounts();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  // The proof is only staged here; it is uploaded once the transfer has posted.
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [uploadKey, setUploadKey] = useState(newIdempotencyKey);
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
      feeAmount: "",
      feeAccountId: "",
      feeBorneBy: "source",
    },
  });
  const fromId = useWatch({ control, name: "fromCashAccountId" });
  const toId = useWatch({ control, name: "toCashAccountId" });
  const currency = useWatch({ control, name: "currency" });
  const amount = useWatch({ control, name: "amount" });
  const feeAmount = useWatch({ control, name: "feeAmount" });
  const feeAccountId = useWatch({ control, name: "feeAccountId" });
  const feeBorneBy = useWatch({ control, name: "feeBorneBy" });
  const fee = transferFee(feeAmount);
  const from = byId.get(fromId);
  const to = byId.get(toId);
  const feeAccount = ledgerById.get(feeAccountId);
  const ledgerLabel = (id: string | undefined) => {
    const account = id ? ledgerById.get(id) : undefined;
    return account ? accountLabel(account) : undefined;
  };
  const feeAccountOptions = useMemo(() => accountOptions(ledger, { types: ["expense"] }), [ledger]);

  const cashAccountOptions = cashAccounts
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
        // All three or none: the API books the fee only with its account and who bears it.
        ...(transferFee(values.feeAmount) && {
          feeAmount: values.feeAmount.replace(",", "."),
          feeAccountId: values.feeAccountId,
          feeBorneBy: values.feeBorneBy,
        }),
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
          fee_amount: "feeAmount",
          fee_account_id: "feeAccountId",
          fee_borne_by: "feeBorneBy",
        }),
      );
      return;
    }
    const href = `/accounting/transfers/${encodeURIComponent(result.data.id)}`;
    await invalidateResource(
      queryClient,
      "/v1/cash/transfers",
      "/v1/cash/accounts",
      "/v1/gl/journal-entries",
      "/v1/reports",
    );
    if (proofFile) {
      const upload = await uploadCashTransferAttachment(result.data.id, proofFile, uploadKey);
      if (!upload.ok) {
        if (shouldRotateIdempotencyKey(upload)) setUploadKey(newIdempotencyKey());
        // The transfer itself posted; land on it so the proof can be retried there.
        toast.error(errorMessage(upload));
        router.push(href);
        return;
      }
    }
    toast.success(t("createdToast"));
    router.push(href);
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

        <ReceiptSplit
          pane={
            <NotePane
              title={t("proof.label")}
              subtitle={t("proof.hint")}
              file={
                proofFile
                  ? {
                      name: proofFile.name,
                      size: proofFile.size,
                      type: proofFile.type,
                      local: proofFile,
                    }
                  : null
              }
              onPick={setProofFile}
              onRemove={proofFile ? () => setProofFile(null) : undefined}
              disabled={isSubmitting}
            />
          }
        >
          <Section title={t("transferSection")}>
            <Section.Content className="grid gap-3 pt-0 sm:grid-cols-2">
              <Controller
                name="fromCashAccountId"
                control={control}
                render={({ field }) => (
                  <SelectField
                    label={t("from")}
                    value={field.value}
                    onChange={pickFrom}
                    options={cashAccountOptions}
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
                    options={cashAccountOptions.filter((o) => o.value !== fromId)}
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
            </Section.Content>
          </Section>

          <Section title={t("feeSection")} subtitle={t("feeSubtitle")}>
            <Section.Content className="grid gap-3 pt-0 sm:grid-cols-2">
              <TextField
                label={t("feeAmount")}
                hint={t("feeAmountHint")}
                inputMode="decimal"
                align="right"
                error={errors.feeAmount?.message}
                {...register("feeAmount")}
              />
              <Controller
                name="feeAccountId"
                control={control}
                render={({ field }) => (
                  <ComboboxField
                    label={t("feeAccount")}
                    value={field.value}
                    onChange={field.onChange}
                    options={feeAccountOptions}
                    emptyText={tc("noResults")}
                    error={errors.feeAccountId?.message}
                  />
                )}
              />
              <div className="sm:col-span-2">
                <Controller
                  name="feeBorneBy"
                  control={control}
                  render={({ field }) => (
                    <RadioCards
                      label={t("feeBorneBy")}
                      value={field.value}
                      onChange={field.onChange}
                      options={[
                        {
                          value: "source",
                          label: t("borneBy.source"),
                          description: t("borneBy.sourceBody"),
                        },
                        {
                          value: "destination",
                          label: t("borneBy.destination"),
                          description: t("borneBy.destinationBody"),
                        },
                      ]}
                    />
                  )}
                />
              </div>
            </Section.Content>
          </Section>

          <Section title={t("referenceSection")}>
            <Section.Content className="grid gap-3 pt-0">
              <TextField
                label={t("referenceLabel")}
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
          <Section title={t("flow.title")}>
            <TransferFlow
              from={from && cashAccountLabel(from)}
              to={to && cashAccountLabel(to)}
              amount={amount}
              currency={currency}
              fee={fee}
              feeBorneBy={feeBorneBy}
              feeAccount={feeAccount && accountLabel(feeAccount)}
              fromLedger={ledgerLabel(from?.glAccountId)}
              toLedger={ledgerLabel(to?.glAccountId)}
            />
          </Section>
        </ReceiptSplit>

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
