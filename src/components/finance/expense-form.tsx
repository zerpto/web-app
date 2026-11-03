"use client";

import type { ReceiptAttachment } from "@zerpto/sdk";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, FormProvider, type UseFormReturn, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { EvidenceGrid, NotePane } from "@/components/orders/receipt-parts";
import { TextLink } from "@/components/ui/text-link";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { DateTimeField } from "@/components/ui/date-time-field";
import { ComboboxField } from "@/components/ui/combobox-field";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Section } from "@/components/ui/detail";
import { PageContainer, PageFooter, PageHeader, QueryError } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import {
  createExpense,
  deleteExpenseAttachment,
  updateExpense,
  uploadExpenseAttachment,
} from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useCrumbs } from "@/lib/breadcrumbs";
import { cashAccountLabel, useCashAccounts } from "@/lib/cash";
import { useCurrencies } from "@/lib/currencies";
import { useBaseCurrency, useTenantTimezone } from "@/lib/finance";
import { nowInput } from "@/lib/format";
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

/** Create (no id) or edit (draft id) an expense: money spent without a vendor bill. */
export function ExpenseForm({ expenseId }: { expenseId?: string }) {
  const t = useTranslations("expenses");
  const baseCurrency = useBaseCurrency();
  const { timeZone, loaded: timeZoneLoaded } = useTenantTimezone();
  const existing = useExpense(expenseId);

  if (!timeZoneLoaded || (expenseId && existing.isPending)) {
    return (
      <div
        aria-busy="true"
        className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }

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
            <TextLink href={`/purchases/expenses/${expenseId}`} variant="secondary">
              {t("openDocument")} {existing.data.number}
            </TextLink>
          </div>
        </PageContainer>
      );
    }
  }

  const initial: ExpenseValues = existing.data
    ? expenseToValues(existing.data, timeZone)
    : {
        vendorId: "",
        payeeName: "",
        expensedAt: nowInput(timeZone),
        currency: baseCurrency,
        cashAccountId: "",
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
  savedAttachments: ReceiptAttachment[];
}) {
  const t = useTranslations("expenses");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const c = useCrumbs();
  const { timeZone } = useTenantTimezone();
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const currencies = useCurrencies();
  const { accounts: cashAccounts } = useCashAccounts();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const [attachments, setAttachments] = useState(savedAttachments);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [proofFiles, setProofFiles] = useState<File[]>([]);
  const [removing, setRemoving] = useState<string | null>(null);
  const savedReceipt = attachments.find((file) => file.kind === "receipt") ?? null;
  const savedProofs = attachments.filter((file) => file.kind === "payment_proof");

  const [uploadReceiptKey, setUploadReceiptKey] = useState(newIdempotencyKey);
  const [uploadProofKey, setUploadProofKey] = useState(newIdempotencyKey);
  const schema = useMemo(() => createExpenseSchema(tv), [tv]);
  const form = useForm<ExpenseValues>({ resolver: zodResolver(schema), defaultValues: initial });
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = form;

  const vendorId = useWatch({ control, name: "vendorId" });
  const payeeName = useWatch({ control, name: "payeeName" });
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
    if (!expenseId) {
      setAttachments((current) => current.filter((file) => file.id !== attachmentId));
      return;
    }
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
      ? await updateExpense(expenseId, expenseToUpdateBody(values, timeZone))
      : await createExpense(expenseToBody(values, timeZone), idempotencyKey);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          vendor_id: "vendorId",
          payee_name: "payeeName",
          expensed_at: "expensedAt",
          currency: "currency",
          cash_account_id: "cashAccountId",
        }),
      );
      return;
    }
    const savedId = result.data.id;
    if (receiptFile) {
      const upload = await uploadExpenseAttachment(
        savedId,
        "receipt",
        receiptFile,
        uploadReceiptKey,
      );
      if (!upload.ok) {
        if (shouldRotateIdempotencyKey(upload)) setUploadReceiptKey(newIdempotencyKey());
        toast.error(errorMessage(upload));
        // The expense itself saved fine; land on it so the attachments can be retried there.
        router.push(`/purchases/expenses/${encodeURIComponent(savedId)}`);
        return;
      }
    }
    if (proofFiles.length > 0) {
      const upload = await uploadExpenseAttachment(
        savedId,
        "payment_proof",
        proofFiles,
        uploadProofKey,
      );
      if (!upload.ok) {
        if (shouldRotateIdempotencyKey(upload)) setUploadProofKey(newIdempotencyKey());
        toast.error(errorMessage(upload));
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
        <form noValidate onSubmit={handleSubmit(onSubmit)}>
          <PageHeader
            title={expenseId && number ? t("editTitle", { number }) : t("newTitle")}
            description={t("newDescription")}
            crumbs={
              expenseId && number
                ? [
                    ...c.nav("/purchases/expenses"),
                    { label: number, href: `/purchases/expenses/${encodeURIComponent(expenseId)}` },
                    { label: tc("edit") },
                  ]
                : [...c.nav("/purchases/expenses"), { label: tc("new") }]
            }
          />
          {formError && <Alert>{formError}</Alert>}

          <div className="grid gap-y-3 lg:grid-cols-[minmax(22rem,30rem)_minmax(0,1fr)] lg:gap-x-(--gutter)">
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-y-3 lg:sticky lg:top-0">
              <Section.Left>
                <NotePane
                  compact
                  video
                  title={t("receiptTitle")}
                  subtitle={t("receiptSubtitle")}
                  dropLabel={t("receiptDrop")}
                  hint={t("receiptHint")}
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
                            playbackUrl: savedReceipt.playbackUrl,
                            status: savedReceipt.status,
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
              <Section.Left title={t("paymentProofTitle")} subtitle={t("paymentProofSubtitle")}>
                <EvidenceGrid
                  fullBleed
                  items={[
                    ...savedProofs.map((saved) => ({
                      key: saved.id,
                      name: saved.filename,
                      size: saved.size,
                      type: saved.contentType,
                      url: saved.downloadUrl,
                      onRemove: () => setRemoving(saved.id),
                    })),
                    ...proofFiles.map((file, index) => ({
                      key: `${file.name}-${file.size}-${index}`,
                      name: file.name,
                      size: file.size,
                      type: file.type,
                      local: file,
                      onRemove: () => setProofFiles((all) => all.filter((_, i) => i !== index)),
                    })),
                  ]}
                  onAdd={(picked) => setProofFiles((all) => [...all, ...picked])}
                  disabled={isSubmitting}
                />
              </Section.Left>
            </div>

            <Section.Wrapper className="min-w-0 *:border-b-zinc-300 lg:*:ml-0 lg:*:border-l lg:*:border-l-zinc-300 lg:*:[--row-start:var(--gutter)] dark:*:border-b-white/20 dark:lg:*:border-l-white/20">
              <Section>
                <Section.Content className="">
                  <PayeeField
                    label={t("payee")}
                    autoFocus={!expenseId}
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
                  <Controller
                    name="expensedAt"
                    control={control}
                    render={({ field }) => (
                      <DateTimeField
                        label={t("expenseDate")}
                        timeZone={timeZone}
                        value={field.value}
                        onChange={field.onChange}
                        error={errors.expensedAt?.message}
                      />
                    )}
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
                        label={t("paidFrom")}
                        hint={t("paidFromHint")}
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
                <LineItemsEditor kind="ap" lockStockedAccount />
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

              <Section className="!border-none !bg-transparent">
                <Section.Content>
                  <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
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
                </Section.Content>
              </Section>
            </Section.Wrapper>
          </div>

          {/* <PageFooter>
            <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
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
          </PageFooter> */}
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
