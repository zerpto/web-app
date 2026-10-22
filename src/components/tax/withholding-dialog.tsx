"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ReceiptPercentIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import Decimal from "decimal.js";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { useBill } from "@/components/finance/lookups";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ComboboxField } from "@/components/ui/combobox-field";
import { Dialog, DialogActions } from "@/components/ui/dialog";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { invalidateAccounting } from "@/lib/api/invalidate";
import { createTaxWithholding } from "@/lib/api/tax-api";
import { useAllRows } from "@/lib/api/use-cursor-list";
import { useApiErrorMessage } from "@/lib/api/use-error-message";
import { dec, taxLabel } from "@/lib/finance";
import { ratePercent, today, useFormatMoney } from "@/lib/format";
import { applyActionError, newIdempotencyKey, shouldRotateIdempotencyKey } from "@/lib/forms";
import { usePph23Rates, useTaxSettings } from "@/lib/tax";
import {
  createWithholdingSchema,
  type WithholdingValues,
  withholdingToBody,
} from "@/lib/validations/tax-assets";

/** Records PPh 23 withheld from a vendor bill; `invoiceId` fixes the bill when opened from it. */
export function WithholdingDialog({
  invoiceId,
  onClose,
}: {
  invoiceId?: string;
  onClose: () => void;
}) {
  const t = useTranslations("withholdings");
  const tc = useTranslations("common");
  const tv = useTranslations("validation");
  const errorMessage = useApiErrorMessage();
  const queryClient = useQueryClient();
  const formatMoney = useFormatMoney();
  const settings = useTaxSettings();
  const { rates } = usePph23Rates();
  const [idempotencyKey, setIdempotencyKey] = useState(newIdempotencyKey);
  const [formError, setFormError] = useState<string | null>(null);
  const schema = useMemo(() => createWithholdingSchema(tv), [tv]);

  const posted = useAllRows("/v1/ap/invoices", {
    filters: { status: "posted" },
    enabled: !invoiceId,
  });
  const partial = useAllRows("/v1/ap/invoices", {
    filters: { status: "partially_paid" },
    enabled: !invoiceId,
  });
  const vendors = useAllRows("/v1/vendors");
  const fixed = useBill(invoiceId);
  const vendorNames = useMemo(
    () => new Map(vendors.rows.map((vendor) => [vendor.id, vendor.name])),
    [vendors.rows],
  );
  const bills = useMemo(
    () => (invoiceId ? (fixed.data ? [fixed.data] : []) : [...posted.rows, ...partial.rows]),
    [invoiceId, fixed.data, posted.rows, partial.rows],
  );
  const billOptions = useMemo(
    () =>
      bills.map((bill) => ({
        value: bill.id,
        label: `${bill.number} · ${vendorNames.get(bill.vendorId) ?? "…"}`,
        description: formatMoney(bill.subtotal, bill.currency),
      })),
    [bills, vendorNames, formatMoney],
  );
  const defaultRate = settings.data?.defaultPph23RateId;

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<WithholdingValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      apInvoiceId: invoiceId ?? "",
      taxRateId: defaultRate ?? "",
      baseAmount: "",
      date: "",
      certificateNumber: "",
    },
  });
  const [billId, rateId, baseAmount] = useWatch({
    control,
    name: ["apInvoiceId", "taxRateId", "baseAmount"],
  });
  const bill = bills.find((candidate) => candidate.id === billId);
  const rate = rates.find((candidate) => candidate.id === rateId);
  const base = baseAmount ? dec(baseAmount) : bill ? new Decimal(bill.subtotal) : null;
  const withheld =
    base && rate
      ? base.times(ratePercent(rate.rate)).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      : null;

  async function onSubmit(values: WithholdingValues) {
    setFormError(null);
    const result = await createTaxWithholding(withholdingToBody(values), idempotencyKey);
    if (!result.ok) {
      if (shouldRotateIdempotencyKey(result)) setIdempotencyKey(newIdempotencyKey());
      setFormError(
        applyActionError(result, errorMessage(result), setError, {
          ap_invoice_id: "apInvoiceId",
          tax_rate_id: "taxRateId",
          base_amount: "baseAmount",
          withholding_date: "date",
          certificate_number: "certificateNumber",
        }),
      );
      return;
    }
    await invalidateAccounting(queryClient);
    toast.success(t("recorded", { amount: formatMoney(result.data.amount, result.data.currency) }));
    onClose();
  }

  return (
    <Dialog
      open
      onClose={isSubmitting ? () => {} : onClose}
      icon={ReceiptPercentIcon}
      title={t("createTitle")}
      description={t("createBody")}
      size="lg"
    >
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
        {formError && <Alert>{formError}</Alert>}
        <Controller
          name="apInvoiceId"
          control={control}
          render={({ field }) => (
            <ComboboxField
              label={t("bill")}
              hint={t("billHint")}
              value={field.value}
              onChange={field.onChange}
              options={billOptions}
              emptyText={tc("noResults")}
              disabled={Boolean(invoiceId)}
              error={errors.apInvoiceId?.message}
            />
          )}
        />
        <div className="grid gap-3.5 sm:grid-cols-2">
          <Controller
            name="taxRateId"
            control={control}
            render={({ field }) => (
              <SelectField
                label={t("rate")}
                value={field.value}
                onChange={field.onChange}
                placeholder={t("ratePlaceholder")}
                options={rates.map((candidate) => ({
                  value: candidate.id,
                  label: taxLabel(candidate),
                }))}
                error={errors.taxRateId?.message}
              />
            )}
          />
          <TextField
            label={t("base")}
            hint={
              bill
                ? t("baseHint", { amount: formatMoney(bill.subtotal, bill.currency) })
                : t("baseHintEmpty")
            }
            inputMode="decimal"
            error={errors.baseAmount?.message}
            {...register("baseAmount")}
          />
          <TextField
            label={t("date")}
            type="date"
            hint={bill ? t("dateHint", { date: bill.invoiceDate }) : undefined}
            error={errors.date?.message}
            {...register("date")}
            max={today()}
          />
          <TextField
            label={t("certificate")}
            hint={t("certificateHint")}
            autoComplete="off"
            error={errors.certificateNumber?.message}
            {...register("certificateNumber")}
          />
        </div>

        {rates.length === 0 && <Alert tone="info">{t("noRates")}</Alert>}

        {withheld && bill && (
          <dl className="space-y-1.5 rounded-xl bg-zinc-50 p-4 text-sm ring-1 ring-zinc-200 ring-inset dark:bg-white/5 dark:ring-white/10">
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-600 dark:text-zinc-400">{t("preview.withheld")}</dt>
              <dd className="font-medium text-zinc-900 tabular-nums dark:text-white">
                {formatMoney(withheld, bill.currency)}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-600 dark:text-zinc-400">{t("preview.payable")}</dt>
              <dd className="font-medium text-zinc-900 tabular-nums dark:text-white">
                {formatMoney(
                  Decimal.max(0, new Decimal(bill.amountDue).minus(withheld)),
                  bill.currency,
                )}
              </dd>
            </div>
          </dl>
        )}

        <DialogActions>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            {tc("cancel")}
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {isSubmitting ? tc("saving") : t("submit")}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
