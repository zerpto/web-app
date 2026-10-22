"use client";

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
import { BackLink } from "@/components/ui/back-link";
import { Button, buttonStyles } from "@/components/ui/button";
import { PageHeader, QueryError } from "@/components/ui/page";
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
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import {
  apInvoiceBody,
  arInvoiceBody,
  blankInvoiceLine,
  createInvoiceSchema,
  invoiceToValues,
  type InvoiceValues,
} from "@/lib/validations/finance";
import { useInvoice } from "./lookups";
import { InvoiceFileField } from "./invoice-file";
import { InvoiceFileSplit } from "./invoice-file-split";
import { LineItemsEditor, type LinesFormValues } from "./line-items-editor";
import { PartyField } from "./party-field";
import { DetailSection } from "@/components/ui/detail";

/** Create (no id) or edit (draft id) a sales invoice / purchase bill. */
export function InvoiceForm({
  kind,
  invoiceId,
  presetParty = "",
}: {
  kind: DocKind;
  invoiceId?: string;
  presetParty?: string;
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
          <BackLink href={doc.invoicesHref}>{t(`backTo.${kind}`)}</BackLink>
          <DetailSection>
            <QueryError error={existing.error} onRetry={() => existing.refetch()} />
          </DetailSection>
        </div>
      );
    }
    if (existing.data.status !== "draft") {
      return (
        <div className="space-y-6">
          <BackLink href={doc.invoicesHref}>{t(`backTo.${kind}`)}</BackLink>
          <Alert tone="info">{t("onlyDrafts")}</Alert>
          <Link href={`${doc.invoicesHref}/${invoiceId}`} className={buttonStyles("secondary")}>
            {t("openDocument")} {existing.data.number}
          </Link>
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
    />
  );
}

function InvoiceFormBody({
  kind,
  invoiceId,
  number,
  initial,
}: {
  kind: DocKind;
  invoiceId?: string;
  number?: string;
  initial: InvoiceValues;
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
  const attachedFile = useWatch({ control, name: "documentId" });

  async function onSubmit(values: InvoiceValues) {
    setFormError(null);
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
    router.push(`${doc.invoicesHref}/${encodeURIComponent(result.data.id)}`);
  }

  return (
    <FormProvider {...(form as unknown as UseFormReturn<LinesFormValues>)}>
      <InvoiceFileSplit documentId={attachedFile}>
        <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <BackLink href={invoiceId ? `${doc.invoicesHref}/${invoiceId}` : doc.invoicesHref}>
            {invoiceId && number ? number : t(`backTo.${kind}`)}
          </BackLink>
          <PageHeader
            title={invoiceId && number ? t(`editTitle.${kind}`, { number }) : t(`newTitle.${kind}`)}
            description={t(`newDescription.${kind}`)}
          />
          {formError && <Alert>{formError}</Alert>}

          <DetailSection className="grid gap-3 py-3 pr-(--gutter) pl-(--row-start) sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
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
                  />
                )}
              />
            </div>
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
          </DetailSection>

          <LineItemsEditor kind={kind} />

          {kind === "ap" && (
            <DetailSection className="space-y-4 py-3 pr-(--gutter) pl-(--row-start)">
              <Controller
                name="documentId"
                control={control}
                render={({ field }) => (
                  <InvoiceFileField
                    value={field.value}
                    onChange={field.onChange}
                    disabled={isSubmitting}
                  />
                )}
              />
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
            </DetailSection>
          )}

          <DetailSection className="py-3 pr-(--gutter) pl-(--row-start)">
            <TextAreaField
              label={t("notes")}
              placeholder={t("notesPlaceholder")}
              {...register("notes")}
            />
          </DetailSection>

          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("draftNote")}</p>
            <div className="flex flex-col-reverse gap-3 sm:flex-row">
              <Button
                variant="secondary"
                onClick={() =>
                  router.push(invoiceId ? `${doc.invoicesHref}/${invoiceId}` : doc.invoicesHref)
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
      </InvoiceFileSplit>
    </FormProvider>
  );
}
