"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { PartyField } from "@/components/finance/party-field";
import { SplitForm, SplitSection } from "@/components/files/split-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { SwitchField } from "@/components/ui/switch-field";
import { Section } from "@/components/ui/detail";
import { PageContainer, PageFooter, PageHeader, QueryError } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { TextLink } from "@/components/ui/text-link";
import { invalidateResource } from "@/lib/api/invalidate";
import { createQuotation, updateQuotation } from "@/lib/api/operations-api";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useCurrencies } from "@/lib/currencies";
import { taxLabel, useBaseCurrency, useTaxRates } from "@/lib/finance";
import { today } from "@/lib/format";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { QUOTATIONS_HREF, useQuotation } from "@/lib/quotations";
import {
  blankQuotation,
  createQuotationSchema,
  quotationToBody,
  quotationToUpdate,
  quotationToValues,
  type QuotationValues,
} from "@/lib/validations/quotation";
import { QuotationLinesEditor } from "./quotation-lines-editor";

/** Create (no id) or edit (draft id) a quotation to a customer, on its own page. */
export function QuotationForm({
  quotationId,
  presetCustomer = "",
}: {
  quotationId?: string;
  presetCustomer?: string;
}) {
  const t = useTranslations("quotation");
  const to = useTranslations("orders");
  const baseCurrency = useBaseCurrency();
  const existing = useQuotation(quotationId);

  if (quotationId) {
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
          <Section>
            <Section.Content className="space-y-3">
              <Alert tone="info">{to("onlyDrafts")}</Alert>
              <TextLink href={`${QUOTATIONS_HREF}/${quotationId}`} variant="secondary">
                {t("openQuotation", { number: existing.data.number })}
              </TextLink>
            </Section.Content>
          </Section>
        </PageContainer>
      );
    }
  }

  const initial = existing.data
    ? quotationToValues(existing.data)
    : { ...blankQuotation(baseCurrency, presetCustomer), quoteDate: today() };

  return (
    <QuotationFormBody quotationId={quotationId} number={existing.data?.number} initial={initial} />
  );
}

function QuotationFormBody({
  quotationId,
  number,
  initial,
}: {
  quotationId?: string;
  number?: string;
  initial: QuotationValues;
}) {
  const t = useTranslations("quotation");
  const tr = useTranslations("rfq");
  const to = useTranslations("orders");
  const td = useTranslations("documents");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const currencies = useCurrencies();
  const { taxRates } = useTaxRates();
  const [key, setKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  // Staged in the browser only: the API has no attachment endpoint for this document yet.
  const [file, setFile] = useState<File | null>(null);
  const schema = useMemo(() => createQuotationSchema(tv), [tv]);
  const form = useForm<QuotationValues>({ resolver: zodResolver(schema), defaultValues: initial });
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = form;
  const freightIncluded = useWatch({ control, name: "freightIncludedInPrice" });
  const sampleAvailable = useWatch({ control, name: "sampleAvailable" });
  // The request reference is only asked for when the quotation answers one.
  const [answersRequest, setAnswersRequest] = useState(
    Boolean(initial.rfqNumber || initial.rfqDate || initial.rfqReplyBy),
  );
  const [linesError, setLinesError] = useState(false);
  const back = quotationId
    ? `${QUOTATIONS_HREF}/${encodeURIComponent(quotationId)}`
    : QUOTATIONS_HREF;

  const currencyOptions = useMemo(
    () =>
      currencies.rows.length > 0
        ? currencies.rows.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))
        : [{ value: initial.currency, label: initial.currency }],
    [currencies.rows, initial.currency],
  );
  const taxOptions = [
    { value: "", label: td("noTax") },
    ...taxRates
      .filter((rate) => rate.status === "active")
      .map((rate) => ({ value: rate.id, label: taxLabel(rate) })),
  ];
  const deliveryChoices = [
    { value: "", label: tr("deliveryTermsNone") },
    { value: "delivered", label: tr("deliveryTermsValue.delivered") },
    { value: "pickup", label: tr("deliveryTermsValue.pickup") },
  ];

  function toggleRequest(on: boolean) {
    setAnswersRequest(on);
    if (!on) for (const name of ["rfqNumber", "rfqDate", "rfqReplyBy"] as const) setValue(name, "");
  }

  async function onSubmit(values: QuotationValues) {
    setFormError(null);
    setLinesError(false);
    const result = quotationId
      ? await updateQuotation(quotationId, quotationToUpdate(values))
      : await createQuotation(quotationToBody(values), key);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setKey(newIdempotencyKey());
      // The API can only say the lines as a whole are wrong, not which one: show its own message.
      setFormError(
        applyActionError(
          result,
          result.field === "lines" ? result.message : errorMessage(result),
          setError,
          {
            customer_id: "customerId",
            quote_date: "quoteDate",
            valid_until: "validUntil",
            currency: "currency",
            rfq_number: "rfqNumber",
            rfq_date: "rfqDate",
            rfq_reply_by: "rfqReplyBy",
            payment_terms_days: "paymentTermsDays",
            delivery_terms: "deliveryTerms",
            lead_time_days: "leadTimeDays",
            sample_note: "sampleNote",
            freight_cost: "freightCost",
            freight_included_in_price: "freightIncludedInPrice",
            freight_tax_included: "freightTaxIncluded",
            freight_tax_rate_id: "freightTaxRateId",
          },
        ),
      );
      setLinesError(result.field === "lines");
      return;
    }
    await invalidateResource(queryClient, "/v1/sales/quotations");
    toast.success(
      to(quotationId ? "draftUpdated" : "draftCreated", { number: result.data.number }),
    );
    router.push(`${QUOTATIONS_HREF}/${encodeURIComponent(result.data.id)}`);
  }

  return (
    <FormProvider {...form}>
      <PageContainer>
        <form noValidate onSubmit={handleSubmit(onSubmit)}>
          <PageHeader
            title={
              quotationId && number
                ? to("editTitle.quotation", { number })
                : to("newTitle.quotation")
            }
            description={t("formDescription")}
          />
          {formError && <Alert className="mb-3">{formError}</Alert>}

          <SplitForm file={file} onChange={setFile} disabled={isSubmitting}>
            <SplitSection>
              <Section.Content className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div className="sm:col-span-2">
                  <Controller
                    name="customerId"
                    control={control}
                    render={({ field }) => (
                      <PartyField
                        kind="ar"
                        label={td("party.ar")}
                        value={field.value}
                        onChange={field.onChange}
                        error={errors.customerId?.message}
                      />
                    )}
                  />
                </div>
                <TextField
                  label={to("date.quotation")}
                  type="date"
                  error={errors.quoteDate?.message}
                  {...register("quoteDate")}
                />
                <TextField
                  label={to("secondDate.quotation")}
                  type="date"
                  hint={to("secondDateHint.quotation")}
                  error={errors.validUntil?.message}
                  {...register("validUntil")}
                />
                <Controller
                  name="currency"
                  control={control}
                  render={({ field }) => (
                    <SelectField
                      label={td("currency")}
                      value={field.value}
                      onChange={field.onChange}
                      options={currencyOptions}
                      error={errors.currency?.message}
                    />
                  )}
                />
              </Section.Content>
            </SplitSection>

            <SplitSection
              title={t("items")}
              subtitle={t("itemsHint")}
              className={
                linesError ? "ring-danger-500 dark:ring-danger-400 ring-1 ring-inset" : undefined
              }
            >
              <QuotationLinesEditor />
            </SplitSection>

            <SplitSection title={t("termsTitle")} subtitle={t("termsHint")}>
              <Section.Content className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <TextField
                  label={tr("paymentTerms")}
                  hint={tr("paymentTermsHint")}
                  inputMode="numeric"
                  align="right"
                  error={errors.paymentTermsDays?.message}
                  {...register("paymentTermsDays")}
                />
                <TextField
                  label={tr("leadTime")}
                  hint={tr("leadTimeHint")}
                  inputMode="numeric"
                  align="right"
                  error={errors.leadTimeDays?.message}
                  {...register("leadTimeDays")}
                />
                <Controller
                  name="deliveryTerms"
                  control={control}
                  render={({ field }) => (
                    <SelectField
                      label={tr("deliveryTermsOffered")}
                      value={field.value}
                      onChange={field.onChange}
                      options={deliveryChoices}
                      error={errors.deliveryTerms?.message}
                    />
                  )}
                />
                <div className="hidden lg:block" />
                <TextField
                  label={tr("freightCost")}
                  hint={tr("freightCostHint")}
                  inputMode="decimal"
                  align="right"
                  disabled={freightIncluded}
                  error={errors.freightCost?.message}
                  {...register("freightCost")}
                />
                <Controller
                  name="freightTaxRateId"
                  control={control}
                  render={({ field }) => (
                    <SelectField
                      label={tr("freightTaxRate")}
                      value={field.value}
                      onChange={field.onChange}
                      options={taxOptions}
                      disabled={freightIncluded}
                      error={errors.freightTaxRateId?.message}
                    />
                  )}
                />
                <div className="flex flex-col justify-center gap-2 sm:col-span-2">
                  <Controller
                    name="freightIncludedInPrice"
                    control={control}
                    render={({ field }) => (
                      <CheckboxField
                        label={tr("freightIncluded")}
                        checked={field.value}
                        onChange={field.onChange}
                        error={errors.freightIncludedInPrice?.message}
                      />
                    )}
                  />
                  <Controller
                    name="freightTaxIncluded"
                    control={control}
                    render={({ field }) => (
                      <CheckboxField
                        label={tr("freightTaxIncluded")}
                        checked={field.value}
                        onChange={field.onChange}
                        disabled={freightIncluded}
                      />
                    )}
                  />
                </div>
              </Section.Content>
            </SplitSection>

            <SplitSection>
              <Section.Content className="space-y-3">
                <div className="max-w-2xl">
                  <SwitchField
                    label={t("answersRequest")}
                    description={t("answersRequestHint")}
                    checked={answersRequest}
                    onChange={toggleRequest}
                  />
                </div>
                {answersRequest && (
                  <div className="grid gap-3 sm:grid-cols-3 lg:max-w-4xl">
                    <TextField
                      label={t("rfqNumber")}
                      error={errors.rfqNumber?.message}
                      {...register("rfqNumber")}
                    />
                    <TextField
                      label={t("rfqDate")}
                      type="date"
                      error={errors.rfqDate?.message}
                      {...register("rfqDate")}
                    />
                    <TextField
                      label={t("rfqReplyBy")}
                      type="date"
                      error={errors.rfqReplyBy?.message}
                      {...register("rfqReplyBy")}
                    />
                  </div>
                )}
              </Section.Content>
              <Section.Content className="space-y-3 border-t border-zinc-200 dark:border-white/10">
                <div className="max-w-2xl">
                  <Controller
                    name="sampleAvailable"
                    control={control}
                    render={({ field }) => (
                      <SwitchField
                        label={t("sampleAvailable")}
                        description={t("sampleHint")}
                        checked={field.value}
                        onChange={field.onChange}
                      />
                    )}
                  />
                </div>
                {sampleAvailable && (
                  <div className="lg:max-w-4xl">
                    <TextField
                      label={t("sampleNote")}
                      placeholder={t("sampleNotePlaceholder")}
                      error={errors.sampleNote?.message}
                      {...register("sampleNote")}
                    />
                  </div>
                )}
              </Section.Content>
            </SplitSection>

            <SplitSection title={td("notes")}>
              <Section.Content>
                <TextAreaField placeholder={td("notesPlaceholder")} {...register("notes")} />
              </Section.Content>
            </SplitSection>
          </SplitForm>

          <PageFooter>
            <div className="flex w-full items-center justify-between gap-2">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {to("draftNote.quotation")}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  onClick={() => router.push(back)}
                  disabled={isSubmitting}
                >
                  {tc("cancel")}
                </Button>
                <Button type="submit" loading={isSubmitting}>
                  {isSubmitting ? td("saving") : td("saveDraft")}
                </Button>
              </div>
            </div>
          </PageFooter>
        </form>
      </PageContainer>
    </FormProvider>
  );
}
