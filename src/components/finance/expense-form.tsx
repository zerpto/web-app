"use client";

import type { FileAttachment } from "@zerpto/sdk";
import { useCurrencies } from "@/lib/currencies";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, FormProvider, type UseFormReturn, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button, buttonStyles } from "@/components/ui/button";
import { ComboboxField } from "@/components/ui/combobox-field";
import { PageContainer, PageHeader, QueryError } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import {
  createExpense,
  deleteExpenseAttachment,
  updateExpense,
  uploadExpenseAttachments,
} from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { accountOptions, useAccounts, useBaseCurrency } from "@/lib/finance";
import { today } from "@/lib/format";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { PAYMENT_METHODS } from "@/lib/validations/finance";
import {
  blankExpenseLine,
  createExpenseSchema,
  expenseToBody,
  expenseToUpdateBody,
  expenseToValues,
  type ExpenseValues,
} from "@/lib/validations/expenses";
import { useExpense } from "./expense-lookups";
import { LineItemsEditor, type LinesFormValues } from "./line-items-editor";
import { PayeeField } from "./payee-field";
import { Section } from "@/components/ui/detail";
import {
  NotePane,
  AttachmentsPane,
  EvidenceGrid,
  ReceiptSplit,
} from "@/components/orders/receipt-parts";

/** Create (no id) or edit (draft id) an expense: money spent without a vendor bill. */
export function ExpenseForm({ expenseId }: { expenseId?: string }) {
  const t = useTranslations("expenses");
  const baseCurrency = useBaseCurrency();
  const existing = useExpense(expenseId);

  if (expenseId) {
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
        <div className="space-y-6">
          <Section>
            <QueryError error={existing.error} onRetry={() => existing.refetch()} />
          </Section>
        </div>
      );
    }
    if (existing.data.status !== "draft") {
      return (
        <div className="space-y-6">
          <Alert tone="info">{t("onlyDrafts")}</Alert>
          <Link href={`/purchases/expenses/${expenseId}`} className={buttonStyles("secondary")}>
            {t("openDocument")} {existing.data.number}
          </Link>
        </div>
      );
    }
  }

  const initial: ExpenseValues = existing.data
    ? expenseToValues(existing.data)
    : {
        vendorId: "",
        payeeName: "",
        expenseDate: today(),
        currency: baseCurrency,
        bankAccountId: "",
        method: "bank_transfer",
        reference: "",
        notes: "",
        lines: [{ ...blankExpenseLine }],
      };

  return (
    <ExpenseFormBody
      expenseId={expenseId}
      number={existing.data?.number}
      initial={initial}
      savedAttachments={existing.data?.attachments ?? []}
    />
  );
}

function ExpenseFormBody({
  expenseId,
  number,
  initial,
  savedAttachments,
}: {
  expenseId?: string;
  number?: string;
  initial: ExpenseValues;
  savedAttachments: FileAttachment[];
}) {
  const t = useTranslations("expenses");
  const td = useTranslations("documents");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const currencies = useCurrencies();
  const { accounts } = useAccounts();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const [attachments, setAttachments] = useState(savedAttachments);
  const [newFiles, setNewFiles] = useState<File[]>([]);

  const [uploadKey, setUploadKey] = useState(newIdempotencyKey);
  const schema = useMemo(() => createExpenseSchema(tv), [tv]);
  const form = useForm<ExpenseValues>({ resolver: zodResolver(schema), defaultValues: initial });
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = form;

  // const savedDocumentId = useWatch({ control, name: "documentId" });
  const [expenseFile, setExpenseFile] = useState<File | null>(null);
  // const savedFile = useExpenseDocument(expenseFile ? undefined : savedDocumentId);

  const vendorId = useWatch({ control, name: "vendorId" });
  const payeeName = useWatch({ control, name: "payeeName" });
  const currencyOptions = useMemo(
    () =>
      currencies.rows.length > 0
        ? currencies.rows.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))
        : [{ value: initial.currency, label: initial.currency }],
    [currencies.rows, initial.currency],
  );
  const bankOptions = useMemo(() => accountOptions(accounts, { types: ["asset"] }), [accounts]);

  async function removeExisting(attachmentId: string) {
    if (!expenseId) return;
    const result = await deleteExpenseAttachment(expenseId, attachmentId);
    if (!result.ok) {
      toast.error(errorMessage(result));
      return;
    }
    setAttachments((current) => current.filter((file) => file.id !== attachmentId));
  }

  async function onSubmit(values: ExpenseValues) {
    setFormError(null);
    const result = expenseId
      ? await updateExpense(expenseId, expenseToUpdateBody(values))
      : await createExpense(expenseToBody(values), idempotencyKey);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          vendor_id: "vendorId",
          payee_name: "payeeName",
          expense_date: "expenseDate",
          currency: "currency",
          bank_account_id: "bankAccountId",
        }),
      );
      return;
    }
    const savedId = result.data.id;
    if (newFiles.length > 0) {
      const upload = await uploadExpenseAttachments(savedId, newFiles, uploadKey);
      if (!upload.ok) {
        if (shouldRotateIdempotencyKey(upload)) setUploadKey(newIdempotencyKey());
        toast.error(errorMessage(upload));
        // The expense itself saved fine; land on it so the receipts can be retried there.
        router.push(`/purchases/expenses/${encodeURIComponent(savedId)}`);
        return;
      }
    }
    await invalidateResource(queryClient, "/v1/expenses");
    toast.success(t(expenseId ? "draftUpdated" : "draftCreated", { number: result.data.number }));
    router.push(`/purchases/expenses/${encodeURIComponent(savedId)}`);
  }

  return (
    <FormProvider {...(form as unknown as UseFormReturn<LinesFormValues>)}>
      <PageContainer>
        <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <PageHeader
            title={expenseId && number ? t("editTitle", { number }) : t("newTitle")}
            description={t("newDescription")}
          />
          {formError && <Alert>{formError}</Alert>}

          {/* <ReceiptSplit
            pane={
              <NotePane
                                title={td("file.label")}
                                subtitle={td("file.hint")}
                                file={
                                  expenseFile
                                    ? {
                                        name: expenseFile.name,
                                        size: expenseFile.size,
                                        type: expenseFile.type,
                                        local: expenseFile,
                                      }
                                    : savedFile.data
                                      ? {
                                          name: savedFile.data.filename,
                                          size: savedFile.data.size,
                                          type: savedFile.data.contentType,
                                          url: savedFile.data.downloadUrl,
                                        }
                                      : null
                                }
                                onPick={setExpenseFile}
                                // A staged replacement can be dropped (back to the saved file); the saved one can't.
                                onRemove={expenseFile ? () => setExpenseFile(null) : undefined}
                                disabled={isSubmitting}
                              />
              // <AttachmentsPane
              //   title={t("attachmentsTitle")}
              //   subtitle={t("attachmentsSubtitle")}
              // >
              //   <EvidenceGrid
              //     items={[
              //       ...attachments.map((file) => ({
              //         key: file.id,
              //         name: file.filename,
              //         size: file.size,
              //         type: file.contentType,
              //         url: file.downloadUrl,
              //         onRemove: () => removeExisting(file.id),
              //       })),
              //       ...newFiles.map((file, index) => ({
              //         key: `${file.name}-${file.size}-${index}`,
              //         name: file.name,
              //         size: file.size,
              //         type: file.type,
              //         local: file,
              //         onRemove: () => setNewFiles((all) => all.filter((_, i) => i !== index)),
              //       })),
              //     ]}
              //     onAdd={(picked) => setNewFiles((all) => [...all, ...picked])}
              //     disabled={isSubmitting}
              //     tall
              //   />
              // </AttachmentsPane>
            }
          >
            <Section title={t("payeeTitle")}>
              <Section.Content className="pt-0">
                <PayeeField
                  label={t("payee")}
                  vendorId={vendorId}
                  payeeName={payeeName}
                  onChange={({ vendorId: nextVendorId, payeeName: nextPayeeName }) => {
                    form.setValue("vendorId", nextVendorId, { shouldValidate: true });
                    form.setValue("payeeName", nextPayeeName, { shouldValidate: true });
                  }}
                  error={errors.vendorId?.message ?? errors.payeeName?.message}
                />
              </Section.Content>
            </Section>

            <Section title={t("detailsTitle")}>
              <Section.Content className="grid gap-3 pt-0 sm:grid-cols-2 lg:grid-cols-3">
                <TextField
                  label={t("expenseDate")}
                  type="date"
                  error={errors.expenseDate?.message}
                  {...register("expenseDate")}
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
                  name="bankAccountId"
                  control={control}
                  render={({ field }) => (
                    <ComboboxField
                      label={t("paidFrom")}
                      hint={t("paidFromHint")}
                      value={field.value}
                      onChange={field.onChange}
                      options={bankOptions}
                      emptyText={tc("noResults")}
                      error={errors.bankAccountId?.message}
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
              <LineItemsEditor kind="ap" />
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
          </ReceiptSplit> */}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("draftNote")}</p>
            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              <Button
                variant="secondary"
                onClick={() =>
                  router.push(
                    expenseId ? `/purchases/expenses/${expenseId}` : "/purchases/expenses",
                  )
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
        </form>
      </PageContainer>
    </FormProvider>
  );
}
