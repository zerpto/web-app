"use client";

import { useCurrencies } from "@/lib/currencies";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, FormProvider, type UseFormReturn, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { TextLink } from "@/components/ui/text-link";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader, QueryError } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { SwitchField } from "@/components/ui/switch-field";
import { TextField } from "@/components/ui/text-field";
import {
  createApInvoice,
  createArInvoice,
  updateApInvoice,
  updateArInvoice,
} from "@/lib/api/finance-api";
import { invalidateResource } from "@/lib/api/invalidate";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { DOCS, type DocKind, useBaseCurrency } from "@/lib/finance";
import { today } from "@/lib/format";
import { uploadInvoiceDocument } from "@/lib/api/operations-api";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import {
  apInvoiceBody,
  arInvoiceBody,
  blankInvoiceLine,
  createInvoiceSchema,
  invoiceToValues,
  type InvoiceValues,
} from "@/lib/validations/finance";
import { useInvoice, useParty } from "./lookups";
import { useInvoiceDocument } from "./invoice-file";
import { LineItemsEditor, type LinesFormValues } from "./line-items-editor";
import { PartyField } from "./party-field";
import { DetailSection, Section } from "@/components/ui/detail";
import { NotePane, ReceiptSplit } from "@/components/orders/receipt-parts";
import { VendorInfo } from "./vendor-info";

/** Create (no id) or edit (draft id) a sales invoice / purchase bill. */
export function InvoiceForm({
  kind,
  invoiceId,
  presetParty = "",
  lockParty,
  backHref,
  savedHref,
}: {
  kind: DocKind;
  invoiceId?: string;
  presetParty?: string;
  /** Shows the preset party read-only (the party-scoped route). */
  lockParty?: boolean;
  /** Where Cancel goes (default: the list, or the draft being edited). */
  backHref?: string;
  /** Where to go after saving (default: the document under the global list). */
  savedHref?: (id: string) => string;
}) {
  const t = useTranslations("documents");
  const baseCurrency = useBaseCurrency();
  const doc = DOCS[kind];
  const existing = useInvoice(kind, invoiceId);

  if (invoiceId) {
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
          <DetailSection>
            <QueryError error={existing.error} onRetry={() => existing.refetch()} />
          </DetailSection>
        </div>
      );
    }
    if (existing.data.status !== "draft") {
      return (
        <div className="space-y-6">
          <Alert tone="info">{t("onlyDrafts")}</Alert>
          <TextLink href={`${doc.invoicesHref}/${invoiceId}`} variant="secondary">
            {t("openDocument")} {existing.data.number}
          </TextLink>
        </div>
      );
    }
  }

  const initial: InvoiceValues = existing.data
    ? invoiceToValues(existing.data)
    : {
        partyId: presetParty,
        vendorInvoiceNumber: "",
        invoiceDate: today(),
        dueDate: "",
        currency: baseCurrency,
        notes: "",
        documentId: "",
        applyDownPayments: false,
        lines: [{ ...blankInvoiceLine }],
      };

  return (
    <InvoiceFormBody
      kind={kind}
      invoiceId={invoiceId}
      number={existing.data?.number}
      initial={initial}
      lockParty={lockParty}
      backHref={backHref}
      savedHref={savedHref}
    />
  );
}

function InvoiceFormBody({
  kind,
  invoiceId,
  number,
  initial,
  lockParty,
  backHref,
  savedHref,
}: {
  kind: DocKind;
  invoiceId?: string;
  number?: string;
  initial: InvoiceValues;
  lockParty?: boolean;
  backHref?: string;
  savedHref?: (id: string) => string;
}) {
  const t = useTranslations("documents");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const doc = DOCS[kind];
  const currencies = useCurrencies();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createInvoiceSchema(tv), [tv]);
  const form = useForm<InvoiceValues>({ resolver: zodResolver(schema), defaultValues: initial });
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = form;
  const currencyOptions = useMemo(
    () =>
      currencies.rows.length > 0
        ? currencies.rows.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))
        : [{ value: initial.currency, label: initial.currency }],
    [currencies.rows, initial.currency],
  );
  const savedDocumentId = useWatch({ control, name: "documentId" });
  // The vendor's invoice is only staged here; `onSubmit` uploads it before the bill is saved.
  const [invoiceFile, setInvoiceFile] = useState<File | null>(null);
  const [uploaded, setUploaded] = useState<{ file: File; id: string } | null>(null);
  const [uploadKey, setUploadKey] = useState(newIdempotencyKey);
  const savedFile = useInvoiceDocument(invoiceFile ? undefined : savedDocumentId);
  const vendorFixed = kind === "ap" && Boolean(lockParty);
  const vendor = useParty("ap", vendorFixed ? initial.partyId : undefined);

  async function onSubmit(formValues: InvoiceValues) {
    setFormError(null);
    let values = formValues;
    if (kind === "ap" && invoiceFile) {
      let documentId = uploaded?.file === invoiceFile ? uploaded.id : "";
      if (!documentId) {
        const upload = await uploadInvoiceDocument(invoiceFile, uploadKey);
        if (!upload.ok) {
          if (shouldRotateIdempotencyKey(upload)) setUploadKey(newIdempotencyKey());
          setFormError(errorMessage(upload));
          return;
        }
        documentId = upload.data.id;
        setUploaded({ file: invoiceFile, id: documentId });
        setUploadKey(newIdempotencyKey());
      }
      values = { ...values, documentId };
    }
    let result;
    if (kind === "ar") {
      const body = arInvoiceBody(values);
      result = invoiceId
        ? await updateArInvoice(invoiceId, body)
        : await createArInvoice(body, idempotencyKey);
    } else {
      const body = apInvoiceBody(values);
      result = invoiceId
        ? await updateApInvoice(invoiceId, body)
        : await createApInvoice(body, idempotencyKey);
    }
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          customer_id: "partyId",
          vendor_id: "partyId",
          vendor_invoice_number: "vendorInvoiceNumber",
          document_id: "documentId",
          invoice_date: "invoiceDate",
          due_date: "dueDate",
          currency: "currency",
        }),
      );
      return;
    }
    await invalidateResource(queryClient, doc.invoicesPath);
    toast.success(t(invoiceId ? "draftUpdated" : "draftCreated", { number: result.data.number }));
    router.push(
      savedHref?.(result.data.id) ?? `${doc.invoicesHref}/${encodeURIComponent(result.data.id)}`,
    );
  }

  const details = (
    <>
      <Section title={vendorFixed ? (vendor.data?.name ?? "…") : undefined}>
        <Section.Content className={vendorFixed ? "pt-0" : undefined}>
          {vendorFixed ? (
            vendor.data ? (
              <VendorInfo vendor={vendor.data} />
            ) : (
              <div className="h-10 animate-pulse rounded bg-zinc-100 dark:bg-white/5" />
            )
          ) : (
            <Controller
              name="partyId"
              control={control}
              render={({ field }) => (
                <PartyField
                  kind={kind}
                  label={t(`party.${kind}`)}
                  value={field.value}
                  onChange={field.onChange}
                  error={errors.partyId?.message}
                  disabled={lockParty}
                />
              )}
            />
          )}
        </Section.Content>
      </Section>

      <Section title={t("detailsTitle")}>
        <Section.Content className="grid gap-3 pt-0 sm:grid-cols-2">
          {kind === "ap" && (
            <div className="sm:col-span-2">
              <TextField
                label={t("vendorInvoiceNumber")}
                hint={t("vendorInvoiceNumberHint")}
                error={errors.vendorInvoiceNumber?.message}
                {...register("vendorInvoiceNumber")}
              />
            </div>
          )}
          <TextField
            label={t("invoiceDate")}
            type="date"
            error={errors.invoiceDate?.message}
            {...register("invoiceDate")}
          />
          <TextField
            label={t("dueDateLabel")}
            type="date"
            hint={t("dueDateHint")}
            error={errors.dueDate?.message}
            {...register("dueDate")}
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
        </Section.Content>
      </Section>

      <Section title={t("lines")}>
        <LineItemsEditor kind={kind} />
      </Section>

      <Section>
        <Section.Content className="flex flex-col gap-4">
          {kind === "ap" && (
            <Controller
              name="applyDownPayments"
              control={control}
              render={({ field }) => (
                <SwitchField
                  label={t("applyDownPayments")}
                  description={t("applyDownPaymentsHint")}
                  checked={field.value}
                  onChange={field.onChange}
                />
              )}
            />
          )}
          <TextAreaField
            label={t("notes")}
            placeholder={t("notesPlaceholder")}
            {...register("notes")}
          />
        </Section.Content>
      </Section>
    </>
  );

  return (
    <FormProvider {...(form as unknown as UseFormReturn<LinesFormValues>)}>
      <PageContainer>
        <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <PageHeader
            title={invoiceId && number ? t(`editTitle.${kind}`, { number }) : t(`newTitle.${kind}`)}
            description={t(`newDescription.${kind}`)}
          />
          {formError && <Alert>{formError}</Alert>}

          {kind === "ap" ? (
            <ReceiptSplit
              pane={
                <NotePane
                  title={t("file.label")}
                  subtitle={t("file.hint")}
                  file={
                    invoiceFile
                      ? {
                          name: invoiceFile.name,
                          size: invoiceFile.size,
                          type: invoiceFile.type,
                          local: invoiceFile,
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
                  onPick={setInvoiceFile}
                  // A staged replacement can be dropped (back to the saved file); the saved one can't.
                  onRemove={invoiceFile ? () => setInvoiceFile(null) : undefined}
                  disabled={isSubmitting}
                />
              }
            >
              {details}
            </ReceiptSplit>
          ) : (
            <Section.Wrapper>{details}</Section.Wrapper>
          )}

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("draftNote")}</p>
            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              <Button
                variant="secondary"
                onClick={() =>
                  router.push(
                    invoiceId ? `${doc.invoicesHref}/${invoiceId}` : (backHref ?? doc.invoicesHref),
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
