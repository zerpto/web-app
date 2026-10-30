"use client";

import type { ReceiptAttachment } from "@zerpto/sdk";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, FormProvider, type UseFormReturn, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { NotePane } from "@/components/orders/receipt-parts";
import { Alert } from "@/components/ui/alert";
import { Button, buttonStyles } from "@/components/ui/button";
import { ComboboxField } from "@/components/ui/combobox-field";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Section } from "@/components/ui/detail";
import { PageContainer, PageFooter, PageHeader, QueryError } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import {
  createIncome,
  deleteIncomeAttachment,
  updateIncome,
  uploadIncomeAttachment,
} from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useCrumbs } from "@/lib/breadcrumbs";
import { cashAccountLabel, useCashAccounts } from "@/lib/cash";
import { useCurrencies } from "@/lib/currencies";
import { useBaseCurrency } from "@/lib/finance";
import { today } from "@/lib/format";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { PAYMENT_METHODS } from "@/lib/validations/finance";
import {
  blankIncomeLine,
  createIncomeSchema,
  incomeToBody,
  incomeToUpdateBody,
  incomeToValues,
  type IncomeValues,
} from "@/lib/validations/income";
import { useIncome } from "./income-lookups";
import { LineItemsEditor, type LinesFormValues } from "./line-items-editor";
import { PayerField } from "./payer-field";

/** Create (no id) or edit (draft id) an income entry: money received without a customer invoice. */
export function IncomeForm({ incomeId }: { incomeId?: string }) {
  const t = useTranslations("income");
  const baseCurrency = useBaseCurrency();
  const existing = useIncome(incomeId);

  if (incomeId) {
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
            <Link href={`/sales/income/${incomeId}`} className={buttonStyles("secondary")}>
              {t("openDocument")} {existing.data.number}
            </Link>
          </div>
        </PageContainer>
      );
    }
  }

  const initial: IncomeValues = existing.data
    ? incomeToValues(existing.data)
    : {
        customerId: "",
        payerName: "",
        incomeDate: today(),
        currency: baseCurrency,
        cashAccountId: "",
        method: "bank_transfer",
        reference: "",
        notes: "",
        lines: [{ ...blankIncomeLine }],
      };

  return (
    <IncomeFormBody
      incomeId={incomeId}
      number={existing.data?.number}
      initial={initial}
      savedAttachments={existing.data?.attachments ?? []}
    />
  );
}

function IncomeFormBody({
  incomeId,
  number,
  initial,
  savedAttachments,
}: {
  incomeId?: string;
  number?: string;
  initial: IncomeValues;
  savedAttachments: ReceiptAttachment[];
}) {
  const t = useTranslations("income");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const c = useCrumbs();
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const currencies = useCurrencies();
  const { accounts: cashAccounts } = useCashAccounts();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const [attachments, setAttachments] = useState(savedAttachments);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const savedReceipt = attachments.find((file) => file.kind === "receipt") ?? null;
  const savedProof = attachments.find((file) => file.kind === "payment_proof") ?? null;

  const [uploadReceiptKey, setUploadReceiptKey] = useState(newIdempotencyKey);
  const [uploadProofKey, setUploadProofKey] = useState(newIdempotencyKey);
  const schema = useMemo(() => createIncomeSchema(tv), [tv]);
  const form = useForm<IncomeValues>({ resolver: zodResolver(schema), defaultValues: initial });
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = form;

  const customerId = useWatch({ control, name: "customerId" });
  const payerName = useWatch({ control, name: "payerName" });
  const currencyOptions = useMemo(
    () =>
      currencies.rows.length > 0
        ? currencies.rows.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))
        : [{ value: initial.currency, label: initial.currency }],
    [currencies.rows, initial.currency],
  );
  const cashAccountOptions = useMemo(
    () =>
      cashAccounts
        .filter((account) => account.status === "active")
        .map((account) => ({ value: account.id, label: cashAccountLabel(account) })),
    [cashAccounts],
  );

  async function removeExisting(attachmentId: string) {
    if (!incomeId) {
      setAttachments((current) => current.filter((file) => file.id !== attachmentId));
      return;
    }
    const result = await deleteIncomeAttachment(incomeId, attachmentId);
    if (!result.ok) {
      toast.error(errorMessage(result));
      return;
    }
    setAttachments((current) => current.filter((file) => file.id !== attachmentId));
  }

  async function onSubmit(values: IncomeValues) {
    setFormError(null);
    const result = incomeId
      ? await updateIncome(incomeId, incomeToUpdateBody(values))
      : await createIncome(incomeToBody(values), idempotencyKey);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          customer_id: "customerId",
          payer_name: "payerName",
          income_date: "incomeDate",
          currency: "currency",
          cash_account_id: "cashAccountId",
        }),
      );
      return;
    }
    const savedId = result.data.id;
    if (receiptFile) {
      const upload = await uploadIncomeAttachment(
        savedId,
        "receipt",
        receiptFile,
        uploadReceiptKey,
      );
      if (!upload.ok) {
        if (shouldRotateIdempotencyKey(upload)) setUploadReceiptKey(newIdempotencyKey());
        toast.error(errorMessage(upload));
        // The income entry itself saved fine; land on it so the attachments can be retried there.
        router.push(`/sales/income/${encodeURIComponent(savedId)}`);
        return;
      }
    }
    if (proofFile) {
      const upload = await uploadIncomeAttachment(
        savedId,
        "payment_proof",
        proofFile,
        uploadProofKey,
      );
      if (!upload.ok) {
        if (shouldRotateIdempotencyKey(upload)) setUploadProofKey(newIdempotencyKey());
        toast.error(errorMessage(upload));
        router.push(`/sales/income/${encodeURIComponent(savedId)}`);
        return;
      }
    }
    await invalidateResource(queryClient, "/v1/income");
    toast.success(t(incomeId ? "draftUpdated" : "draftCreated", { number: result.data.number }));
    router.push(`/sales/income/${encodeURIComponent(savedId)}`);
  }

  return (
    <FormProvider {...(form as unknown as UseFormReturn<LinesFormValues>)}>
      <PageContainer>
        <form noValidate onSubmit={handleSubmit(onSubmit)}>
          <PageHeader
            title={incomeId && number ? t("editTitle", { number }) : t("newTitle")}
            description={t("newDescription")}
            crumbs={
              incomeId && number
                ? [
                    ...c.nav("/sales/income"),
                    { label: number, href: `/sales/income/${encodeURIComponent(incomeId)}` },
                    { label: tc("edit") },
                  ]
                : [...c.nav("/sales/income"), { label: tc("new") }]
            }
          />
          {formError && <Alert>{formError}</Alert>}

          <div className="grid gap-y-3 lg:grid-cols-[minmax(22rem,30rem)_minmax(0,1fr)] lg:gap-x-(--gutter)">
            <div className="lg:sticky lg:top-0 lg:max-h-[56rem] lg:overflow-y-auto">
              <Section.Left>
                <NotePane
                  compact
                  title={t("receiptTitle")}
                  subtitle={t("receiptSubtitle")}
                  file={
                    receiptFile
                      ? {
                          name: receiptFile.name,
                          size: receiptFile.size,
                          type: receiptFile.type,
                          local: receiptFile,
                        }
                      : savedReceipt
                        ? {
                            name: savedReceipt.filename,
                            size: savedReceipt.size,
                            type: savedReceipt.contentType,
                            url: savedReceipt.downloadUrl,
                          }
                        : null
                  }
                  onPick={setReceiptFile}
                  // A staged replacement can be dropped (back to the saved file); the saved one is
                  // removed from the server instead, with confirmation.
                  onRemove={
                    receiptFile
                      ? () => setReceiptFile(null)
                      : savedReceipt
                        ? () => setRemoving(savedReceipt.id)
                        : undefined
                  }
                  disabled={isSubmitting}
                />
              </Section.Left>
              <Section.Left>
                <NotePane
                  compact
                  title={t("paymentProofTitle")}
                  subtitle={t("paymentProofSubtitle")}
                  file={
                    proofFile
                      ? {
                          name: proofFile.name,
                          size: proofFile.size,
                          type: proofFile.type,
                          local: proofFile,
                        }
                      : savedProof
                        ? {
                            name: savedProof.filename,
                            size: savedProof.size,
                            type: savedProof.contentType,
                            url: savedProof.downloadUrl,
                          }
                        : null
                  }
                  onPick={setProofFile}
                  onRemove={
                    proofFile
                      ? () => setProofFile(null)
                      : savedProof
                        ? () => setRemoving(savedProof.id)
                        : undefined
                  }
                  disabled={isSubmitting}
                />
              </Section.Left>
            </div>

            <Section.Wrapper className="min-w-0 *:border-b-zinc-300 lg:*:ml-0 lg:*:border-l lg:*:border-l-zinc-300 lg:*:[--row-start:var(--gutter)] dark:*:border-b-white/20 dark:lg:*:border-l-white/20">
              <Section>
                <Section.Content>
                  <PayerField
                    label={t("payer")}
                    customerId={customerId}
                    payerName={payerName}
                    onChange={({ customerId: nextCustomerId, payerName: nextPayerName }) => {
                      form.setValue("customerId", nextCustomerId, { shouldValidate: true });
                      form.setValue("payerName", nextPayerName, { shouldValidate: true });
                    }}
                    error={errors.customerId?.message ?? errors.payerName?.message}
                  />
                </Section.Content>
              </Section>

              <Section title={t("detailsTitle")}>
                <Section.Content className="grid gap-3 pt-0 sm:grid-cols-2 lg:grid-cols-3">
                  <TextField
                    label={t("incomeDate")}
                    type="date"
                    error={errors.incomeDate?.message}
                    {...register("incomeDate")}
                  />
                  <Controller
                    name="currency"
                    control={control}
                    render={({ field }) => (
                      <SelectField
                        label={t("currency")}
                        value={field.value}
                        onChange={field.onChange}
                        options={currencyOptions}
                        error={errors.currency?.message}
                      />
                    )}
                  />
                  <Controller
                    name="method"
                    control={control}
                    render={({ field }) => (
                      <SelectField
                        label={t("methodLabel")}
                        value={field.value}
                        onChange={field.onChange}
                        options={PAYMENT_METHODS.map((value) => ({
                          value,
                          label: t(`methods.${value}`),
                        }))}
                      />
                    )}
                  />
                  <Controller
                    name="cashAccountId"
                    control={control}
                    render={({ field }) => (
                      <ComboboxField
                        label={t("paidInto")}
                        hint={t("paidIntoHint")}
                        value={field.value}
                        onChange={field.onChange}
                        options={cashAccountOptions}
                        emptyText={tc("noResults")}
                        error={errors.cashAccountId?.message}
                      />
                    )}
                  />
                  <TextField
                    label={t("referenceLabel")}
                    placeholder={t("referencePlaceholder")}
                    {...register("reference")}
                  />
                </Section.Content>
              </Section>

              <Section title={t("lines")}>
                <LineItemsEditor kind="ar" />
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
          </div>

          <PageFooter>
            <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("draftNote")}</p>
              <div className="flex flex-col-reverse gap-3 sm:flex-row">
                <Button
                  variant="secondary"
                  onClick={() =>
                    router.push(incomeId ? `/sales/income/${incomeId}` : "/sales/income")
                  }
                  disabled={isSubmitting}
                >
                  {tc("cancel")}
                </Button>
                <Button type="submit" loading={isSubmitting}>
                  {isSubmitting ? t("saving") : t("saveDraft")}
                </Button>
              </div>
            </div>
          </PageFooter>
        </form>
      </PageContainer>

      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title={t("removeAttachmentTitle")}
        description={t("removeAttachmentBody")}
        confirmLabel={tc("remove")}
        onConfirm={async () => {
          if (!removing) return false;
          await removeExisting(removing);
          return true;
        }}
      />
    </FormProvider>
  );
}
