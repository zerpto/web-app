"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { SplitForm, SplitSection } from "@/components/files/split-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CheckboxField } from "@/components/ui/checkbox-field";
import { Section } from "@/components/ui/detail";
import { PageContainer, PageFooter, PageHeader, QueryError } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { TextLink } from "@/components/ui/text-link";
import { invalidateResource } from "@/lib/api/invalidate";
import { createRfqQuote, updateRfqQuote } from "@/lib/api/operations-api";
import { useAllRows } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useCrumbs } from "@/lib/breadcrumbs";
import { useTaxRates } from "@/lib/finance";
import { today } from "@/lib/format";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { QuoteLineSection } from "./rfq-quote-lines";
import { canQuote, RFQ_HREF, type Rfq, type RfqQuote, useRfq } from "@/lib/rfq";
import {
  blankQuoteDeliveries,
  createRfqQuoteSchema,
  quoteToBody,
  quoteToUpdate,
  quoteToValues,
  type RfqQuoteValues,
} from "@/lib/validations/operations";

/** Record (no quote id) or change a vendor's reply to a sent request, on its own page. */
export function RfqQuoteForm({
  rfqId,
  quoteId,
  presetVendor = "",
}: {
  rfqId: string;
  quoteId?: string;
  presetVendor?: string;
}) {
  const t = useTranslations("rfq");
  const rfq = useRfq(rfqId);
  const href = `${RFQ_HREF}/${encodeURIComponent(rfqId)}`;

  if (rfq.isPending) {
    return (
      <div
        aria-busy="true"
        className="h-96 animate-pulse rounded-2xl bg-zinc-100 dark:bg-white/5"
      />
    );
  }
  if (rfq.isError) {
    return (
      <PageContainer>
        <Section>
          <QueryError error={rfq.error} onRetry={() => rfq.refetch()} />
        </Section>
      </PageContainer>
    );
  }

  const quote = quoteId ? rfq.data.quotes.find((q) => q.id === quoteId) : undefined;
  if (!canQuote(rfq.data) || (quoteId && !quote)) {
    return (
      <PageContainer>
        <Section>
          <Section.Content className="space-y-3">
            <Alert tone="info">{quoteId && !quote ? t("quoteNotFound") : t("quotesClosed")}</Alert>
            <TextLink href={href} variant="secondary">
              {t("openRfq", { number: rfq.data.number })}
            </TextLink>
          </Section.Content>
        </Section>
      </PageContainer>
    );
  }

  const initial: RfqQuoteValues = quote
    ? quoteToValues(rfq.data, quote)
    : {
        vendorId: rfq.data.vendorIds.includes(presetVendor) ? presetVendor : "",
        quoteDate: today(),
        validUntil: "",
        leadTimeDays: "",
        deliveryTerms: "",
        notes: "",
        freightCost: "",
        freightIncludedInPrice: false,
        freightTaxIncluded: false,
        freightTaxRateId: "",
        lines: rfq.data.lines.map((line) => ({
          rfqLineId: line.id,
          unitPrice: "",
          taxIncluded: false,
          taxRateId: "",
          moq: "",
          leadTimeDays: "",
          priceBreaks: [],
          deliveries: blankQuoteDeliveries(line),
        })),
      };

  return <QuoteFormBody rfq={rfq.data} quote={quote} initial={initial} />;
}

function QuoteFormBody({
  rfq,
  quote,
  initial,
}: {
  rfq: Rfq;
  quote?: RfqQuote;
  initial: RfqQuoteValues;
}) {
  const t = useTranslations("rfq");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const c = useCrumbs();
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const vendors = useAllRows("/v1/vendors");
  const { taxRates } = useTaxRates();
  const [key, setKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  // Staged in the browser only: the API has no attachment endpoint for this document yet.
  const [file, setFile] = useState<File | null>(null);
  const schema = useMemo(() => createRfqQuoteSchema(tv), [tv]);
  const form = useForm<RfqQuoteValues>({ resolver: zodResolver(schema), defaultValues: initial });
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = form;
  const freightIncluded = useWatch({ control, name: "freightIncludedInPrice" });
  const href = `${RFQ_HREF}/${encodeURIComponent(rfq.id)}`;

  // A vendor has one quote per request: only invited vendors without a quote yet can be picked.
  const quoted = new Set(rfq.quotes.map((q) => q.vendorId));
  const vendorOptions = vendors.rows
    .filter((vendor) => rfq.vendorIds.includes(vendor.id) && (quote || !quoted.has(vendor.id)))
    .map((vendor) => ({ value: vendor.id, label: vendor.name, description: vendor.code }));
  const taxOptions = [
    { value: "", label: t("noTax") },
    ...taxRates.map((rate) => ({ value: rate.id, label: rate.name })),
  ];
  const deliveryChoices = [
    { value: "", label: t("deliveryTermsNone") },
    { value: "delivered", label: t("deliveryTermsValue.delivered") },
    { value: "pickup", label: t("deliveryTermsValue.pickup") },
  ];

  async function onSubmit(values: RfqQuoteValues) {
    setFormError(null);
    const result = quote
      ? await updateRfqQuote(rfq.id, quote.id, quoteToUpdate(values))
      : await createRfqQuote(rfq.id, quoteToBody(values), key);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          vendor_id: "vendorId",
          quote_date: "quoteDate",
          valid_until: "validUntil",
          lead_time_days: "leadTimeDays",
          delivery_terms: "deliveryTerms",
          freight_cost: "freightCost",
          freight_included_in_price: "freightIncludedInPrice",
          freight_tax_included: "freightTaxIncluded",
          freight_tax_rate_id: "freightTaxRateId",
        }),
      );
      return;
    }
    await invalidateResource(queryClient, "/v1/purchasing/rfqs");
    toast.success(t(quote ? "quoteUpdated" : "quoteCreated"));
    router.push(href);
  }

  return (
    <FormProvider {...form}>
      <PageContainer>
        <form noValidate onSubmit={handleSubmit(onSubmit)}>
          <PageHeader
            title={quote ? t("editQuoteTitle") : t("newQuoteTitle")}
            description={t("quoteDescription", { number: rfq.number })}
            crumbs={[
              ...c.nav(RFQ_HREF),
              { label: rfq.number, href },
              { label: quote ? tc("edit") : tc("new") },
            ]}
          />
          {formError && <Alert className="mb-3">{formError}</Alert>}

          <SplitForm file={file} onChange={setFile} disabled={isSubmitting}>
            <SplitSection>
              <Section.Content className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Controller
                  name="vendorId"
                  control={control}
                  render={({ field }) => (
                    <SelectField
                      label={t("vendor")}
                      value={field.value}
                      onChange={field.onChange}
                      options={vendorOptions}
                      placeholder={t("chooseVendor")}
                      disabled={Boolean(quote)}
                      error={errors.vendorId?.message}
                    />
                  )}
                />
                <TextField
                  label={t("quoteDate")}
                  type="date"
                  error={errors.quoteDate?.message}
                  {...register("quoteDate")}
                />
                <TextField
                  label={t("validUntil")}
                  type="date"
                  error={errors.validUntil?.message}
                  {...register("validUntil")}
                />
                <TextField
                  label={t("leadTime")}
                  hint={t("leadTimeHint")}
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
                      label={t("deliveryTermsOffered")}
                      value={field.value}
                      onChange={field.onChange}
                      options={deliveryChoices}
                      error={errors.deliveryTerms?.message}
                    />
                  )}
                />
              </Section.Content>
            </SplitSection>

            <SplitSection title={t("freight")}>
              <Section.Content className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <TextField
                  label={t("freightCost")}
                  hint={t("freightCostHint")}
                  inputMode="decimal"
                  disabled={freightIncluded}
                  error={errors.freightCost?.message}
                  {...register("freightCost")}
                />
                <Controller
                  name="freightTaxRateId"
                  control={control}
                  render={({ field }) => (
                    <SelectField
                      label={t("freightTaxRate")}
                      value={field.value}
                      onChange={field.onChange}
                      options={taxOptions}
                      disabled={freightIncluded}
                      error={errors.freightTaxRateId?.message}
                    />
                  )}
                />
                <div className="flex flex-col justify-end gap-2 pb-2 sm:col-span-2">
                  <Controller
                    name="freightTaxIncluded"
                    control={control}
                    render={({ field }) => (
                      <CheckboxField
                        label={t("freightTaxIncluded")}
                        checked={field.value}
                        onChange={field.onChange}
                        disabled={freightIncluded}
                      />
                    )}
                  />
                  <Controller
                    name="freightIncludedInPrice"
                    control={control}
                    render={({ field }) => (
                      <CheckboxField
                        label={t("freightIncluded")}
                        checked={field.value}
                        onChange={field.onChange}
                        error={errors.freightIncludedInPrice?.message}
                      />
                    )}
                  />
                </div>
              </Section.Content>
            </SplitSection>

            {rfq.lines.map((line, index) => (
              <QuoteLineSection key={line.id} index={index} line={line} taxOptions={taxOptions} />
            ))}
            {typeof errors.lines?.message === "string" && <Alert>{errors.lines.message}</Alert>}
            {typeof errors.lines?.root?.message === "string" && (
              <Alert>{errors.lines.root.message}</Alert>
            )}

            <SplitSection title={t("quoteNotes")}>
              <Section.Content>
                <TextAreaField placeholder={t("notesPlaceholder")} {...register("notes")} />
              </Section.Content>
            </SplitSection>
          </SplitForm>

          <PageFooter>
            <Button variant="secondary" onClick={() => router.push(href)} disabled={isSubmitting}>
              {tc("cancel")}
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {isSubmitting ? tc("saving") : tc("save")}
            </Button>
          </PageFooter>
        </form>
      </PageContainer>
    </FormProvider>
  );
}
