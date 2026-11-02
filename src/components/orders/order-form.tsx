"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Controller, FormProvider, type UseFormReturn, useForm } from "react-hook-form";
import { toast } from "sonner";
import { LineItemsEditor, type LinesFormValues } from "@/components/finance/line-items-editor";
import { useParty } from "@/components/finance/lookups";
import { PartyField } from "@/components/finance/party-field";
import { TextLink } from "@/components/ui/text-link";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PageContainer, PageFooter, PageHeader, QueryError } from "@/components/ui/page";
import { SelectField } from "@/components/ui/select-field";
import { TextAreaField } from "@/components/ui/textarea-field";
import { TextField } from "@/components/ui/text-field";
import { invalidateResource } from "@/lib/api/invalidate";
import {
  createPurchaseOrder,
  createQuotation,
  createSalesOrder,
  updatePurchaseOrder,
  updateQuotation,
  updateSalesOrder,
} from "@/lib/api/operations-api";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { useBaseCurrency } from "@/lib/finance";
import { useCurrencies } from "@/lib/currencies";
import { optDate, today, toDateInput } from "@/lib/format";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import {
  type AnyOrder,
  ORDERS,
  type OrderKind,
  orderDate,
  orderPartyId,
  orderSecondDate,
  useOrder,
} from "@/lib/orders";
import {
  blankInvoiceLine,
  createOrderSchema,
  orderToValues,
  type OrderValues,
  purchaseOrderBody,
  quotationBody,
  salesOrderBody,
} from "@/lib/validations/finance";
import { Section } from "@/components/ui/detail";
import { VendorInfo } from "../finance/vendor-info";

/** Create (no id) or edit (draft id) a quotation, sales order or purchase order. */
export function OrderForm({
  kind,
  orderId,
  presetParty = "",
  lockParty = false,
  top,
  backHref,
  savedHref,
  orderHref,
}: {
  kind: OrderKind;
  orderId?: string;
  presetParty?: string;
  /** The order is for `presetParty` only: the party field is left out. */
  lockParty?: boolean;
  /** Replaces the default back link and title (the page supplies its own header). */
  top?: React.ReactNode;
  /** Where back and Cancel go for a new order (default: the order list). */
  backHref?: string;
  /** Where to go after a new order is saved (default: the order's own page). */
  savedHref?: (orderId: string) => string;
  /** Where back, Cancel and save go for an existing order (default: the order's own page). */
  orderHref?: (orderId: string) => string;
}) {
  const t = useTranslations("orders");
  const baseCurrency = useBaseCurrency();
  const config = ORDERS[kind];
  const existing = useOrder(kind, orderId);

  if (orderId) {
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
          <TextLink href={`${config.href}/${orderId}`} variant="secondary">
            {t("openOrder")} {existing.data.number}
          </TextLink>
        </div>
      );
    }
  }

  const order = existing.data as AnyOrder | undefined;
  const initial: OrderValues = order
    ? orderToValues({
        ...order,
        partyId: orderPartyId(order),
        date: toDateInput(orderDate(order)),
        secondDate: orderSecondDate(order) ? toDateInput(orderSecondDate(order)!) : "",
      })
    : {
        partyId: presetParty,
        date: today(),
        secondDate: "",
        currency: baseCurrency,
        notes: "",
        lines: [{ ...blankInvoiceLine }],
      };

  return (
    <OrderFormBody
      kind={kind}
      orderId={orderId}
      number={order?.number}
      initial={initial}
      lockParty={lockParty}
      top={top}
      backHref={backHref}
      savedHref={savedHref}
      orderHref={orderHref}
    />
  );
}

function OrderFormBody({
  kind,
  orderId,
  number,
  initial,
  lockParty,
  top,
  backHref,
  savedHref,
  orderHref,
}: {
  kind: OrderKind;
  orderId?: string;
  number?: string;
  initial: OrderValues;
  lockParty: boolean;
  top?: React.ReactNode;
  backHref?: string;
  savedHref?: (orderId: string) => string;
  orderHref?: (orderId: string) => string;
}) {
  const t = useTranslations("orders");
  const td = useTranslations("documents");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const router = useRouter();
  const config = ORDERS[kind];
  const party = useParty(config.party, lockParty ? initial.partyId : undefined);
  const currencies = useCurrencies();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const [linesError, setLinesError] = useState(false);
  const schema = useMemo(() => createOrderSchema(tv), [tv]);
  const form = useForm<OrderValues>({ resolver: zodResolver(schema), defaultValues: initial });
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

  async function onSubmit(values: OrderValues) {
    setFormError(null);
    setLinesError(false);
    const result =
      kind === "quotation"
        ? orderId
          ? await updateQuotation(orderId, quotationBody(values))
          : await createQuotation(quotationBody(values), idempotencyKey)
        : kind === "sales_order"
          ? orderId
            ? await updateSalesOrder(orderId, salesOrderBody(values))
            : await createSalesOrder(salesOrderBody(values), idempotencyKey)
          : orderId
            ? await updatePurchaseOrder(orderId, {
                ...purchaseOrderBody(values),
                expectedDate: optDate(values.secondDate) ?? null,
              })
            : await createPurchaseOrder(purchaseOrderBody(values), idempotencyKey);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      // The API can only say the lines as a whole are wrong, not which line; show its own
      // message rather than a translated one, since there's no code to translate it from.
      const isLinesError = result.field === "lines";
      setFormError(
        applyActionError(result, isLinesError ? result.message : errorMessage(result), setError, {
          customer_id: "partyId",
          vendor_id: "partyId",
          quote_date: "date",
          order_date: "date",
          valid_until: "secondDate",
          delivery_date: "secondDate",
          expected_date: "secondDate",
          currency: "currency",
        }),
      );
      setLinesError(isLinesError);
      return;
    }
    await invalidateResource(queryClient, config.path);
    toast.success(t(orderId ? "draftUpdated" : "draftCreated", { number: result.data.number }));
    router.push(
      !orderId && savedHref
        ? savedHref(result.data.id)
        : orderId && orderHref
          ? orderHref(orderId)
          : `${config.href}/${encodeURIComponent(result.data.id)}`,
    );
  }

  return (
    <FormProvider {...(form as unknown as UseFormReturn<LinesFormValues>)}>
      <PageContainer>
        <form noValidate onSubmit={handleSubmit(onSubmit)}>
          {top ?? (
            <PageHeader
              title={orderId && number ? t(`editTitle.${kind}`, { number }) : t(`newTitle.${kind}`)}
              description={t(`newDescription.${kind}`)}
            />
          )}
          {formError && <Alert className="mb-3">{formError}</Alert>}

          <Section.Wrapper>
            <Section>
              <Section.Content>
                {lockParty && party.data && <VendorInfo vendor={party.data} />}

                {!lockParty && (
                  <div className="sm:col-span-2">
                    <Controller
                      name="partyId"
                      control={control}
                      render={({ field }) => (
                        <PartyField
                          kind={config.party}
                          label={td(`party.${config.party}`)}
                          value={field.value}
                          onChange={field.onChange}
                          error={errors.partyId?.message}
                        />
                      )}
                    />
                  </div>
                )}
              </Section.Content>
            </Section>

            <Section>
              <Section.Content className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <TextField
                  label={t(`date.${kind}`)}
                  type="date"
                  error={errors.date?.message}
                  {...register("date")}
                />
                <TextField
                  label={t(`secondDate.${kind}`)}
                  type="date"
                  hint={t(`secondDateHint.${kind}`)}
                  error={errors.secondDate?.message}
                  {...register("secondDate")}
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

            <Section title="Lines">
              <LineItemsEditor kind={config.party} error={linesError} />
            </Section>

            <Section title={td("notes")}>
              <Section.Content>
                <TextAreaField placeholder={td("notesPlaceholder")} {...register("notes")} />
              </Section.Content>
            </Section>
          </Section.Wrapper>

          <PageFooter>
            <div className="flex w-full flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{t(`draftNote.${kind}`)}</p>
              <div className="flex flex-col-reverse gap-3 sm:flex-row">
                <Button
                  variant="secondary"
                  onClick={() =>
                    router.push(
                      orderId
                        ? (orderHref?.(orderId) ?? `${config.href}/${orderId}`)
                        : (backHref ?? config.href),
                    )
                  }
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
