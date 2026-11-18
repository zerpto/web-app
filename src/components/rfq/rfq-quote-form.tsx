"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Section, detailStyles } from "@/components/ui/detail";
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
import { canQuote, RFQ_HREF, type Rfq, type RfqQuote, useRfq } from "@/lib/rfq";
import {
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
        notes: "",
        lines: rfq.data.lines.map((line) => ({
          rfqLineId: line.id,
          unitPrice: "",
          taxRateId: "",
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
  const schema = useMemo(() => createRfqQuoteSchema(tv), [tv]);
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RfqQuoteValues>({ resolver: zodResolver(schema), defaultValues: initial });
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
        }),
      );
      return;
    }
    await invalidateResource(queryClient, "/v1/purchasing/rfqs");
    toast.success(t(quote ? "quoteUpdated" : "quoteCreated"));
    router.push(href);
  }

  return (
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

        <Section.Wrapper>
          <Section>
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
            </Section.Content>
          </Section>

          <Section title={t("prices")} subtitle={t("pricesHint", { currency: rfq.currency })}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-zinc-200 text-left text-zinc-500 dark:border-white/10 dark:text-zinc-400">
                  <tr>
                    <th className={detailStyles.th}>{t("lineDescription")}</th>
                    <th className={`${detailStyles.th} text-right`}>{t("quantity")}</th>
                    <th className={`${detailStyles.th} w-48`}>{t("unitPrice")}</th>
                    <th className={`${detailStyles.th} w-56`}>{t("taxRate")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-white/10">
                  {rfq.lines.map((line, index) => (
                    <tr key={line.id} className="align-top">
                      <td className={detailStyles.td}>{line.description}</td>
                      <td className={`${detailStyles.td} text-right tabular-nums`}>
                        {line.quantity}
                      </td>
                      <td className={detailStyles.td}>
                        <TextField
                          label={t("unitPrice")}
                          compact
                          align="right"
                          inputMode="decimal"
                          placeholder={t("notOffered")}
                          error={errors.lines?.[index]?.unitPrice?.message}
                          {...register(`lines.${index}.unitPrice`)}
                        />
                      </td>
                      <td className={detailStyles.td}>
                        <Controller
                          name={`lines.${index}.taxRateId`}
                          control={control}
                          render={({ field }) => (
                            <SelectField
                              label={t("taxRate")}
                              compact
                              value={field.value}
                              onChange={field.onChange}
                              options={taxOptions}
                            />
                          )}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {typeof errors.lines?.message === "string" && (
              <Section.Content>
                <p role="alert" className="text-danger-700 dark:text-danger-400 text-sm">
                  {errors.lines.message}
                </p>
              </Section.Content>
            )}
            {typeof errors.lines?.root?.message === "string" && (
              <Section.Content>
                <p role="alert" className="text-danger-700 dark:text-danger-400 text-sm">
                  {errors.lines.root.message}
                </p>
              </Section.Content>
            )}
          </Section>

          <Section title={t("quoteNotes")}>
            <Section.Content>
              <TextAreaField placeholder={t("notesPlaceholder")} {...register("notes")} />
            </Section.Content>
          </Section>
        </Section.Wrapper>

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
  );
}
