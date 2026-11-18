"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { XMarkIcon } from "@heroicons/react/20/solid";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, FormProvider, type UseFormReturn, useForm } from "react-hook-form";
import { toast } from "sonner";
import { LineItemsEditor, type LinesFormValues } from "@/components/finance/line-items-editor";
import { PartyName } from "@/components/finance/lookups";
import { PartyField } from "@/components/finance/party-field";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/detail";
import { PageContainer, PageFooter, PageHeader, QueryError } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { TextLink } from "@/components/ui/text-link";
import { invalidateResource } from "@/lib/api/invalidate";
import { createRfq, updateRfq } from "@/lib/api/operations-api";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useCrumbs } from "@/lib/breadcrumbs";
import { useCurrencies } from "@/lib/currencies";
import { useBaseCurrency } from "@/lib/finance";
import { today } from "@/lib/format";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { RFQ_HREF, useRfq } from "@/lib/rfq";
import {
  createRfqSchema,
  rfqToBody,
  rfqToUpdate,
  rfqToValues,
  type RfqValues,
} from "@/lib/validations/operations";

const blankLine = { itemId: "", description: "", quantity: "1" };

/** Create (no id) or edit (draft id) a request for quotation on its own page. */
export function RfqForm({ rfqId }: { rfqId?: string }) {
  const t = useTranslations("rfq");
  const baseCurrency = useBaseCurrency();
  const existing = useRfq(rfqId);

  if (rfqId) {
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
              <Alert tone="info">{t("onlyDrafts")}</Alert>
              <TextLink href={`${RFQ_HREF}/${encodeURIComponent(rfqId)}`} variant="secondary">
                {t("openRfq", { number: existing.data.number })}
              </TextLink>
            </Section.Content>
          </Section>
        </PageContainer>
      );
    }
  }

  const initial: RfqValues = existing.data
    ? rfqToValues(existing.data)
    : {
        rfqDate: today(),
        replyBy: "",
        currency: baseCurrency,
        notes: "",
        vendorIds: [],
        lines: [{ ...blankLine }],
      };

  return <RfqFormBody rfqId={rfqId} number={existing.data?.number} initial={initial} />;
}

function RfqFormBody({
  rfqId,
  number,
  initial,
}: {
  rfqId?: string;
  number?: string;
  initial: RfqValues;
}) {
  const t = useTranslations("rfq");
  const td = useTranslations("documents");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const c = useCrumbs();
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const currencies = useCurrencies();
  const [key, setKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const [linesError, setLinesError] = useState(false);
  const schema = useMemo(() => createRfqSchema(tv), [tv]);
  const form = useForm<RfqValues>({ resolver: zodResolver(schema), defaultValues: initial });
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = form;
  const back = rfqId ? `${RFQ_HREF}/${encodeURIComponent(rfqId)}` : RFQ_HREF;

  const currencyOptions = useMemo(
    () =>
      currencies.rows.length > 0
        ? currencies.rows.map((c) => ({ value: c.code, label: `${c.code} · ${c.name}` }))
        : [{ value: initial.currency, label: initial.currency }],
    [currencies.rows, initial.currency],
  );

  async function onSubmit(values: RfqValues) {
    setFormError(null);
    setLinesError(false);
    const result = rfqId
      ? await updateRfq(rfqId, rfqToUpdate(values))
      : await createRfq(rfqToBody(values), key);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setKey(newIdempotencyKey());
      // As on orders, the API only says the lines as a whole are wrong; show its own message.
      const isLinesError = result.field === "lines";
      setFormError(
        applyActionError(result, isLinesError ? result.message : errorMessage(result), setError, {
          rfq_date: "rfqDate",
          reply_by: "replyBy",
          currency: "currency",
          vendor_ids: "vendorIds",
        }),
      );
      setLinesError(isLinesError);
      return;
    }
    await invalidateResource(queryClient, "/v1/purchasing/rfqs");
    toast.success(t(rfqId ? "draftUpdated" : "draftCreated", { number: result.data.number }));
    router.push(`${RFQ_HREF}/${encodeURIComponent(result.data.id)}`);
  }

  return (
    // The lines editor reads `currency` and `lines` from the form; RFQ lines are a subset of them.
    <FormProvider {...(form as unknown as UseFormReturn<LinesFormValues>)}>
      <PageContainer>
        <form noValidate onSubmit={handleSubmit(onSubmit)}>
          <PageHeader
            title={rfqId && number ? t("editTitle", { number }) : t("newTitle")}
            description={t("newDescription")}
            crumbs={
              rfqId
                ? [...c.nav(RFQ_HREF), { label: number ?? "…", href: back }, { label: tc("edit") }]
                : [...c.nav(RFQ_HREF), { label: tc("new") }]
            }
          />
          {formError && <Alert className="mb-3">{formError}</Alert>}

          <Section.Wrapper>
            {/* Same order as a purchase order: who it goes to, then dates and currency, then lines. */}
            <Section>
              <Section.Content>
                <Controller
                  name="vendorIds"
                  control={control}
                  render={({ field }) => (
                    <VendorsField
                      value={field.value}
                      onChange={field.onChange}
                      error={errors.vendorIds?.message}
                    />
                  )}
                />
              </Section.Content>
            </Section>

            <Section>
              <Section.Content className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <TextField
                  label={t("rfqDate")}
                  type="date"
                  error={errors.rfqDate?.message}
                  {...register("rfqDate")}
                />
                <TextField
                  label={t("replyBy")}
                  type="date"
                  hint={t("replyByHint")}
                  error={errors.replyBy?.message}
                  {...register("replyBy")}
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
            </Section>

            <Section title={t("lines")}>
              <LineItemsEditor kind="ap" pricing={false} error={linesError} />
            </Section>

            <Section title={td("notes")}>
              <Section.Content>
                <TextAreaField placeholder={t("notesPlaceholder")} {...register("notes")} />
              </Section.Content>
            </Section>
          </Section.Wrapper>

          <PageFooter>
            <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("draftNote")}</p>
              <div className="flex flex-col-reverse gap-3 sm:flex-row">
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

/** The vendors asked for a price: the same vendor picker as an order, adding one vendor at a time. */
function VendorsField({
  value,
  onChange,
  error,
}: {
  value: string[];
  onChange: (ids: string[]) => void;
  error?: string;
}) {
  const t = useTranslations("rfq");
  return (
    <div className="space-y-2">
      <PartyField
        kind="ap"
        label={t("vendors")}
        value=""
        onChange={(id) => {
          if (id && !value.includes(id)) onChange([...value, id]);
        }}
        error={error}
      />
      {value.length > 0 ? (
        <ul className="flex flex-wrap gap-2" aria-label={t("vendors")}>
          {value.map((id) => (
            <li
              key={id}
              className="inline-flex items-center gap-1 rounded-md bg-zinc-100 py-1 pr-1 pl-2.5 text-[13px] font-medium text-zinc-800 ring-1 ring-zinc-200 ring-inset dark:bg-white/10 dark:text-zinc-200 dark:ring-white/10"
            >
              <PartyName kind="ap" id={id} />
              <button
                type="button"
                onClick={() => onChange(value.filter((v) => v !== id))}
                aria-label={t("removeVendor")}
                className="focus-visible:outline-brand-600 rounded p-0.5 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 focus-visible:outline-2 dark:hover:bg-white/10 dark:hover:text-zinc-200"
              >
                <XMarkIcon aria-hidden="true" className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("vendorsHint")}</p>
      )}
    </div>
  );
}
