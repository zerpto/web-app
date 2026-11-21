"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { XMarkIcon } from "@heroicons/react/20/solid";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, FormProvider, useForm } from "react-hook-form";
import { toast } from "sonner";
import { PartyName } from "@/components/finance/lookups";
import { PartyField } from "@/components/finance/party-field";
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
import { createRfq, updateRfq } from "@/lib/api/operations-api";
import { useAllRows } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useCrumbs } from "@/lib/breadcrumbs";
import { useCurrencies } from "@/lib/currencies";
import { useBaseCurrency } from "@/lib/finance";
import { today } from "@/lib/format";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { useWarehouses } from "@/lib/inventory";
import { RFQ_HREF, useRfq } from "@/lib/rfq";
import { RfqLinesEditor } from "./rfq-lines-editor";
import {
  blankRfqDelivery,
  blankRfqLine,
  createRfqSchema,
  rfqToBody,
  rfqToUpdate,
  rfqToValues,
  type RfqValues,
} from "@/lib/validations/operations";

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
        contactUserId: "",
        defaultRequiredDate: "",
        defaultWarehouseId: "",
        paymentTermsDays: "",
        deliveryTerms: "",
        requestFreightBreakdown: false,
        groupBy: "item",
        vendorIds: [],
        lines: [{ ...blankRfqLine, deliveries: [{ ...blankRfqDelivery }] }],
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
  const { options: warehouseOptions } = useWarehouses();
  const users = useAllRows("/v1/iam/users");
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

  const contactOptions = useMemo(
    () => [
      { value: "", label: t("contactDefault") },
      ...users.rows
        .filter((user) => user.status === "active")
        .map((user) => ({ value: user.id, label: user.name || user.email })),
    ],
    [users.rows, t],
  );
  const warehouseChoices = useMemo(
    () => [{ value: "", label: t("deliveryTermsNone") }, ...warehouseOptions],
    [warehouseOptions, t],
  );
  const deliveryChoices = useMemo(
    () => [
      { value: "", label: t("deliveryTermsNone") },
      { value: "delivered", label: t("deliveryTermsValue.delivered") },
      { value: "pickup", label: t("deliveryTermsValue.pickup") },
      { value: "either", label: t("deliveryTermsValue.either") },
    ],
    [t],
  );

  const groupingChoices = useMemo(
    () => [
      { value: "item", label: t("groupByItem") },
      { value: "delivery_date", label: t("groupByDate") },
      { value: "warehouse", label: t("groupByWarehouse") },
    ],
    [t],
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
          default_required_date: "defaultRequiredDate",
          default_warehouse_id: "defaultWarehouseId",
          contact_user_id: "contactUserId",
          payment_terms_days: "paymentTermsDays",
          delivery_terms: "deliveryTerms",
          group_by: "groupBy",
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
    <FormProvider {...form}>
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

            <Section title={t("terms")}>
              <Section.Content className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Controller
                  name="contactUserId"
                  control={control}
                  render={({ field }) => (
                    <SelectField
                      label={t("contactUser")}
                      hint={t("contactUserHint")}
                      value={field.value}
                      onChange={field.onChange}
                      options={contactOptions}
                      error={errors.contactUserId?.message}
                    />
                  )}
                />
                <TextField
                  label={t("defaultRequiredDate")}
                  type="date"
                  hint={t("defaultsHint")}
                  error={errors.defaultRequiredDate?.message}
                  {...register("defaultRequiredDate")}
                />
                <Controller
                  name="defaultWarehouseId"
                  control={control}
                  render={({ field }) => (
                    <SelectField
                      label={t("defaultWarehouse")}
                      hint={t("warehouseHint")}
                      value={field.value}
                      onChange={field.onChange}
                      options={warehouseChoices}
                      error={errors.defaultWarehouseId?.message}
                    />
                  )}
                />
                <TextField
                  label={t("paymentTerms")}
                  hint={t("paymentTermsHint")}
                  inputMode="numeric"
                  error={errors.paymentTermsDays?.message}
                  {...register("paymentTermsDays")}
                />
                <Controller
                  name="deliveryTerms"
                  control={control}
                  render={({ field }) => (
                    <SelectField
                      label={t("deliveryTerms")}
                      value={field.value}
                      onChange={field.onChange}
                      options={deliveryChoices}
                      error={errors.deliveryTerms?.message}
                    />
                  )}
                />
                <Controller
                  name="groupBy"
                  control={control}
                  render={({ field }) => (
                    <SelectField
                      label={t("groupDeliveries")}
                      hint={t("groupDeliveriesHint")}
                      value={field.value}
                      onChange={field.onChange}
                      options={groupingChoices}
                      error={errors.groupBy?.message}
                    />
                  )}
                />
                <div className="flex items-end pb-2 sm:col-span-2">
                  <Controller
                    name="requestFreightBreakdown"
                    control={control}
                    render={({ field }) => (
                      <CheckboxField
                        label={t("requestFreight")}
                        checked={field.value}
                        onChange={field.onChange}
                      />
                    )}
                  />
                </div>
              </Section.Content>
            </Section>

            <Section title={t("lines")}>
              <RfqLinesEditor error={linesError} />
            </Section>

            <Section title={td("notes")}>
              <Section.Content>
                <TextAreaField placeholder={t("notesPlaceholder")} {...register("notes")} />
              </Section.Content>
            </Section>
          </Section.Wrapper>

          <PageFooter>
            <div className="flex w-full items-center justify-between gap-2">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{t("draftNote")}</p>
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
